import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import {
  getStoreProducts,
  upsertStoreProduct,
  addStoreCategory,
  encodeProductTags,
  mapPrismaProduct,
  syncStoreCacheProduct,
  isDbConnectionError,
} from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const universe = searchParams.get("universe") || undefined;
    const deals = searchParams.get("deals") === "true";

    const products = await getStoreProducts({
      universe,
      deals,
      includeUnpublished: true,
    });
    return NextResponse.json({ products });
  } catch (error: any) {
    console.error("Admin products GET error:", error);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      price,
      salePrice,
      universe = "BEAUTY_SKIN_HAIR",
      subCategory,
      categoryId,
      categoryName,
      stock = 10,
      sku,
      brand,
      description,
      shortDescription,
      isDeal = false,
      dealBadge,
      tags = [],
      images = [],
      isPublished = true,
      isFeatured = false,
    } = body;

    if (!name || !String(name).trim() || price === undefined || price === "") {
      return NextResponse.json({ error: "Product name and price are required" }, { status: 400 });
    }

    const cleanName = String(name).trim();
    const finalUniverse = universe === "JEWELRY" ? "JEWELRY" : "BEAUTY_SKIN_HAIR";
    const parsedPrice = parseFloat(price);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      return NextResponse.json({ error: "Invalid regular price" }, { status: 400 });
    }

    const parsedSalePrice = salePrice !== undefined && salePrice !== null && salePrice !== "" ? parseFloat(salePrice) : null;
    const isDealActive = Boolean(isDeal || (parsedSalePrice && parsedSalePrice > 0 && parsedSalePrice < parsedPrice));
    const effectiveDealBadge = dealBadge?.trim() || (isDealActive ? "SPECIAL DEAL" : undefined);
    const effectiveSubCategory =
      subCategory ||
      categoryName ||
      (finalUniverse === "JEWELRY" ? "Bridal Chokers & Necklaces" : "Silk Skincare & Serums");

    let catObj = {
      id: categoryId || "cat-default",
      name: categoryName || (finalUniverse === "JEWELRY" ? "Fine Jewellery & Pearls" : "Silk Skincare & Serums"),
      slug: (categoryName || (finalUniverse === "JEWELRY" ? "fine-jewelry" : "silk-skincare"))
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "general",
    };

    if (categoryName) {
      const createdCat = await addStoreCategory({
        name: categoryName,
        universe: finalUniverse,
      });
      catObj = {
        id: createdCat.id,
        name: createdCat.name,
        slug: createdCat.slug,
      };
    }

    const formattedImages =
      Array.isArray(images) && images.length > 0
        ? images
            .map((img: any, idx: number) => ({
              id: `img-${Date.now()}-${idx}`,
              url: typeof img === "string" ? img : img?.url,
              alt: cleanName,
              isPrimary: idx === 0,
              sortOrder: idx,
            }))
            .filter((img) => Boolean(img.url))
        : [];

    const cleanSku =
      sku && typeof sku === "string" && sku.trim()
        ? sku.trim()
        : `VEL-${Date.now().toString().slice(-6)}`;

    const encodedTags = encodeProductTags(Array.isArray(tags) ? tags : [], {
      universe: finalUniverse,
      subCategory: effectiveSubCategory,
      isDeal: isDealActive,
      dealBadge: effectiveDealBadge,
    });

    // 1. Primary write to Prisma PostgreSQL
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

      // Ensure SKU is unique in Prisma
      let finalSku = cleanSku;
      const existingSku = await prisma.product.findUnique({ where: { sku: finalSku } });
      if (existingSku) {
        finalSku = `${cleanSku}-${Date.now().toString().slice(-4)}`;
      }

      let finalCategoryId: string | null = null;
      if (categoryId) {
        const byId = await prisma.category.findUnique({ where: { id: categoryId } });
        if (byId) finalCategoryId = byId.id;
      }
      if (!finalCategoryId && catObj.slug) {
        const cat = await prisma.category.upsert({
          where: { slug: catObj.slug },
          update: { name: catObj.name, isActive: true },
          create: {
            name: catObj.name,
            slug: catObj.slug,
            description: `${catObj.name} [${finalUniverse}]`,
            isActive: true,
          },
        });
        finalCategoryId = cat.id;
      }

      const created = await prisma.product.create({
        data: {
          name: cleanName,
          slug,
          description: description?.trim() || cleanName,
          shortDescription: shortDescription?.trim() || description?.trim()?.slice(0, 110) || null,
          price: parsedPrice,
          salePrice: parsedSalePrice,
          stock: Number.isNaN(parseInt(stock)) ? 10 : parseInt(stock),
          sku: finalSku,
          brand: brand?.trim() || "VELOURA",
          tags: encodedTags,
          categoryId: finalCategoryId,
          isPublished: Boolean(isPublished),
          isFeatured: Boolean(isFeatured),
          images: {
            create: formattedImages.map((img) => ({
              url: img.url,
              alt: cleanName,
              isPrimary: img.isPrimary,
              sortOrder: img.sortOrder,
            })),
          },
        },
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
        },
      });

      const mappedProduct = mapPrismaProduct(created);
      syncStoreCacheProduct(mappedProduct);

      revalidatePath("/");
      revalidatePath("/shop");
      revalidatePath("/admin/products");

      return NextResponse.json({
        success: true,
        product: mappedProduct,
        message: `Product "${cleanName}" published successfully! Live across the store.`,
      });
    } catch (prismaErr: any) {
      if (!isDbConnectionError(prismaErr)) {
        console.error("Prisma create product error:", prismaErr);
        return NextResponse.json(
          { error: prismaErr?.message || "Failed to save product to database" },
          { status: 400 }
        );
      }
      console.warn("Prisma unreachable, falling back to local store-db:", prismaErr?.message);
    }

    // 2. Fallback only when database is unreachable
    const storeProduct = await upsertStoreProduct({
      name: cleanName,
      price: parsedPrice,
      salePrice: parsedSalePrice,
      isDeal: isDealActive,
      dealBadge: effectiveDealBadge,
      universe: finalUniverse,
      subCategory: effectiveSubCategory,
      category: catObj,
      stock: Number.isNaN(parseInt(stock)) ? 10 : parseInt(stock),
      sku: cleanSku,
      brand: brand?.trim() || "VELOURA Haute Atelier",
      description: description?.trim() || cleanName,
      shortDescription: shortDescription?.trim() || description?.trim()?.slice(0, 110) || cleanName,
      tags: Array.isArray(tags) ? tags : [],
      images: formattedImages,
      isPublished: Boolean(isPublished),
      isFeatured: Boolean(isFeatured),
    });

    revalidatePath("/");
    revalidatePath("/shop");

    return NextResponse.json({
      success: true,
      product: storeProduct,
      message: `Product "${cleanName}" published successfully!`,
    });
  } catch (error: any) {
    console.error("Admin product POST error:", error);
    return NextResponse.json({ error: error.message || "Failed to create product" }, { status: 500 });
  }
}
