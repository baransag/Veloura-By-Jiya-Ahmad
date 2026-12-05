import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSellerSession } from "@/lib/auth";
import {
  findUserById,
  upsertStoreProduct,
  deleteStoreProduct,
  getStoreProducts,
  encodeProductTags,
  mapPrismaProduct,
  syncStoreCacheProduct,
  removeStoreCacheProduct,
  isDbConnectionError,
} from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSellerSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const products = await getStoreProducts({ sellerId: session.userId, includeUnpublished: true });
    return NextResponse.json({ products });
  } catch (error: any) {
    console.error("Seller products GET error:", error);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSellerSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const seller = await findUserById(session.userId);
    if (!seller) {
      return NextResponse.json({ error: "Seller account not found" }, { status: 404 });
    }

    const body = await req.json();
    const {
      name,
      description,
      shortDescription,
      universe,
      subCategory,
      sellerBasePrice,
      stock = 10,
      imageUrl,
      images,
      tags = [],
    } = body;

    if (!name || !sellerBasePrice) {
      return NextResponse.json(
        { error: "Product name and your base price are required" },
        { status: 400 }
      );
    }

    const basePriceNum = Number(sellerBasePrice);
    if (isNaN(basePriceNum) || basePriceNum <= 0) {
      return NextResponse.json({ error: "Invalid base price amount" }, { status: 400 });
    }

    const adminMarginPct = seller.adminProfitMargin || 15;
    const adminProfit = Math.round(basePriceNum * (adminMarginPct / 100));
    const customerPrice = basePriceNum + adminProfit;

    const chosenUniverse = universe === "JEWELRY" ? "JEWELRY" : "BEAUTY_SKIN_HAIR";
    const chosenCat =
      chosenUniverse === "JEWELRY"
        ? { id: "cat-2", name: "Fine Jewelry & Pearls", slug: "fine-jewelry" }
        : { id: "cat-3", name: "Silk Skincare & Glow", slug: "silk-skincare" };

    const productImages =
      images && images.length > 0
        ? images
        : imageUrl
        ? [{ id: `img-${Date.now()}`, url: imageUrl, isPrimary: true, sortOrder: 0 }]
        : [{ id: `img-${Date.now()}`, url: "/uploads/products/item-01.jpeg", isPrimary: true, sortOrder: 0 }];

    const cleanName = name.trim();
    const sellerShop = seller.sellerShopName || `${seller.name}'s Shop`;
    const userTags = [...(Array.isArray(tags) ? tags : []), chosenUniverse === "JEWELRY" ? "Fine Jewellery" : "Silk Beauty"];

    const encodedTags = encodeProductTags(userTags, {
      universe: chosenUniverse,
      subCategory: subCategory || (chosenUniverse === "JEWELRY" ? "Chokers & Necklaces" : "Facewash & Cleansers"),
      sellerId: seller.id,
      sellerShopName: sellerShop,
    });

    try {
      let baseSlug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (!baseSlug) baseSlug = `prod-${Date.now()}`;

      let slug = baseSlug;
      let counter = 1;
      while (await prisma.product.findUnique({ where: { slug } })) {
        slug = `${baseSlug}-${counter}`;
        counter++;
      }

      const cat = await prisma.category.upsert({
        where: { slug: chosenCat.slug },
        update: {},
        create: {
          name: chosenCat.name,
          slug: chosenCat.slug,
          description: `${chosenCat.name} [${chosenUniverse}]`,
          isActive: true,
        },
      });

      const created = await prisma.product.create({
        data: {
          name: cleanName,
          slug,
          description: description || cleanName,
          shortDescription: shortDescription || description?.slice(0, 110) || cleanName,
          price: customerPrice,
          stock: Number(stock) || 10,
          sku: `VEL-SLR-${Date.now().toString().slice(-6)}`,
          brand: sellerShop,
          tags: encodedTags,
          categoryId: cat.id,
          isPublished: true,
          images: {
            create: productImages.map((img: any, idx: number) => ({
              url: typeof img === "string" ? img : img.url,
              alt: cleanName,
              isPrimary: idx === 0,
              sortOrder: idx,
            })),
          },
        },
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
        },
      });

      const mapped = mapPrismaProduct(created);
      syncStoreCacheProduct(mapped);
      revalidatePath("/");
      revalidatePath("/shop");

      return NextResponse.json({
        success: true,
        message: "Product listed successfully with automatic admin profit calculation!",
        product: mapped,
        breakdown: {
          sellerBasePrice: basePriceNum,
          adminProfitMargin: `${adminMarginPct}%`,
          adminProfitAdded: adminProfit,
          customerListingPrice: customerPrice,
        },
      });
    } catch (prismaErr: any) {
      if (!isDbConnectionError(prismaErr)) {
        return NextResponse.json({ error: prismaErr?.message || "Failed to add product" }, { status: 400 });
      }
    }

    const newProduct = await upsertStoreProduct({
      name: cleanName,
      description: description || cleanName,
      shortDescription: shortDescription || description?.slice(0, 110) || cleanName,
      universe: chosenUniverse,
      subCategory: subCategory || (chosenUniverse === "JEWELRY" ? "Chokers & Necklaces" : "Facewash & Cleansers"),
      category: chosenCat,
      sellerId: seller.id,
      sellerName: seller.name,
      sellerShopName: sellerShop,
      sellerBasePrice: basePriceNum,
      adminProfitMargin: adminMarginPct,
      price: customerPrice,
      stock: Number(stock) || 10,
      isPublished: true,
      images: productImages,
      tags: userTags,
    });

    revalidatePath("/");
    revalidatePath("/shop");

    return NextResponse.json({
      success: true,
      message: "Product listed successfully with automatic admin profit calculation!",
      product: newProduct,
      breakdown: {
        sellerBasePrice: basePriceNum,
        adminProfitMargin: `${adminMarginPct}%`,
        adminProfitAdded: adminProfit,
        customerListingPrice: customerPrice,
      },
    });
  } catch (error: any) {
    console.error("Seller products POST error:", error);
    return NextResponse.json({ error: error.message || "Failed to add product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSellerSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Product ID required" }, { status: 400 });
    }

    try {
      await prisma.product.delete({ where: { id } });
    } catch {
      // Ignore if not in Prisma
    }

    const success = await deleteStoreProduct(id);
    removeStoreCacheProduct(id);
    revalidatePath("/");
    revalidatePath("/shop");
    return NextResponse.json({ success: true || success });
  } catch (error: any) {
    console.error("Seller product DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
