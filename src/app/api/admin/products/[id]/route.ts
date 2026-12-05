import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import {
  getStoreProductBySlugOrId,
  upsertStoreProduct,
  deleteStoreProduct,
  addStoreCategory,
  encodeProductTags,
  decodeProductTags,
  mapPrismaProduct,
  syncStoreCacheProduct,
  removeStoreCacheProduct,
  isDbConnectionError,
} from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getStoreProductBySlugOrId(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch product" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const admin = await getAdminSession();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const {
      name,
      price,
      salePrice,
      universe,
      subCategory,
      categoryId,
      categoryName,
      stock,
      sku,
      brand,
      description,
      shortDescription,
      isDeal,
      dealBadge,
      tags,
      images,
      isPublished,
      isFeatured,
    } = body;

    try {
      const existing = await prisma.product.findFirst({
        where: { OR: [{ id: params.id }, { slug: params.id }] },
        include: { category: true },
      });

      if (existing) {
        const prevDecoded = decodeProductTags(existing.tags || []);
        const nextUniverse =
          universe === "JEWELRY" || universe === "BEAUTY_SKIN_HAIR"
            ? universe
            : prevDecoded.universe;

        const parsedPrice = price !== undefined ? parseFloat(price) : existing.price;
        const parsedSalePrice =
          salePrice !== undefined
            ? salePrice !== null && salePrice !== ""
              ? parseFloat(salePrice)
              : null
            : existing.salePrice;

        const nextIsDeal =
          isDeal !== undefined
            ? Boolean(isDeal)
            : Boolean(
                prevDecoded.isDeal ||
                  (parsedSalePrice && parsedSalePrice > 0 && parsedSalePrice < parsedPrice)
              );

        const nextDealBadge =
          dealBadge !== undefined
            ? dealBadge?.trim() || undefined
            : prevDecoded.dealBadge || (nextIsDeal ? "SPECIAL DEAL" : undefined);

        let finalCategoryId: string | undefined = undefined;
        if (categoryId) {
          const catById = await prisma.category.findUnique({ where: { id: categoryId } });
          if (catById) finalCategoryId = catById.id;
        } else if (categoryName) {
          const createdCat = await addStoreCategory({
            name: categoryName,
            universe: nextUniverse || "BEAUTY_SKIN_HAIR",
          });
          const catBySlug = await prisma.category.findUnique({ where: { slug: createdCat.slug } });
          if (catBySlug) finalCategoryId = catBySlug.id;
        }

        const nextTags = encodeProductTags(
          Array.isArray(tags) ? tags : prevDecoded.cleanTags,
          {
            universe: nextUniverse,
            subCategory: subCategory || categoryName || prevDecoded.subCategory,
            isDeal: nextIsDeal,
            dealBadge: nextDealBadge,
            sellerId: prevDecoded.sellerId,
            sellerShopName: prevDecoded.sellerShopName,
          }
        );

        const cleanSku =
          sku !== undefined
            ? typeof sku === "string" && sku.trim()
              ? sku.trim()
              : null
            : undefined;

        const updated = await prisma.$transaction(async (tx) => {
          if (Array.isArray(images)) {
            await tx.productImage.deleteMany({
              where: { productId: existing.id },
            });
          }

          return tx.product.update({
            where: { id: existing.id },
            data: {
              ...(name !== undefined && { name: String(name).trim() }),
              ...(price !== undefined && { price: parsedPrice }),
              ...(salePrice !== undefined && { salePrice: parsedSalePrice }),
              ...(stock !== undefined && { stock: Number.isNaN(parseInt(stock)) ? existing.stock : parseInt(stock) }),
              ...(cleanSku !== undefined && { sku: cleanSku }),
              ...(brand !== undefined && { brand: String(brand).trim() || "VELOURA" }),
              ...(description !== undefined && { description: String(description) }),
              ...(shortDescription !== undefined && { shortDescription }),
              tags: nextTags,
              ...(finalCategoryId && { categoryId: finalCategoryId }),
              ...(isPublished !== undefined && { isPublished: Boolean(isPublished) }),
              ...(isFeatured !== undefined && { isFeatured: Boolean(isFeatured) }),
              ...(Array.isArray(images) && {
                images: {
                  create: images
                    .map((img: any, idx: number) => ({
                      url: typeof img === "string" ? img : img?.url,
                      alt: (name || existing.name) as string,
                      isPrimary: idx === 0,
                      sortOrder: idx,
                    }))
                    .filter((img) => Boolean(img.url)),
                },
              }),
            },
            include: {
              images: { orderBy: { sortOrder: "asc" } },
              category: true,
            },
          });
        });

        const mapped = mapPrismaProduct(updated);
        syncStoreCacheProduct(mapped);

        revalidatePath("/");
        revalidatePath("/shop");
        revalidatePath(`/product/${mapped.slug}`);
        revalidatePath("/admin/products");

        return NextResponse.json({ success: true, product: mapped });
      }
    } catch (prismaErr: any) {
      if (!isDbConnectionError(prismaErr)) {
        console.error("Prisma update product error:", prismaErr);
        return NextResponse.json(
          { error: prismaErr?.message || "Failed to update product in database" },
          { status: 400 }
        );
      }
      console.warn("Prisma unreachable in PUT, falling back to store-data:", prismaErr?.message);
    }

    // Fallback: update in store-data (e.g. demo item or offline DB)
    const updatedFallback = await upsertStoreProduct({
      id: params.id,
      ...(name !== undefined && { name }),
      ...(price !== undefined && { price: parseFloat(price) }),
      ...(salePrice !== undefined && { salePrice: salePrice ? parseFloat(salePrice) : null }),
      ...(universe !== undefined && { universe }),
      ...(subCategory !== undefined && { subCategory }),
      ...(stock !== undefined && { stock: parseInt(stock) }),
      ...(sku !== undefined && { sku }),
      ...(brand !== undefined && { brand }),
      ...(description !== undefined && { description }),
      ...(shortDescription !== undefined && { shortDescription }),
      ...(isDeal !== undefined && { isDeal: Boolean(isDeal) }),
      ...(dealBadge !== undefined && { dealBadge }),
      ...(Array.isArray(tags) && { tags }),
      ...(isPublished !== undefined && { isPublished: Boolean(isPublished) }),
      ...(isFeatured !== undefined && { isFeatured: Boolean(isFeatured) }),
      ...(Array.isArray(images) && {
        images: images.map((img: any, idx: number) => ({
          id: `${params.id}-img-${idx}`,
          url: typeof img === "string" ? img : img.url,
          alt: name || "Product Image",
          isPrimary: idx === 0,
          sortOrder: idx,
        })),
      }),
    });

    revalidatePath("/");
    revalidatePath("/shop");

    return NextResponse.json({ success: true, product: updatedFallback });
  } catch (error: any) {
    console.error("Update product error:", error);
    return NextResponse.json({ error: error.message || "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const admin = await getAdminSession();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let deletedFromDb = false;
    try {
      const existing = await prisma.product.findFirst({
        where: { OR: [{ id: params.id }, { slug: params.id }] },
      });
      if (existing) {
        await prisma.product.delete({
          where: { id: existing.id },
        });
        deletedFromDb = true;
      }
    } catch (dbErr: any) {
      if (!isDbConnectionError(dbErr)) {
        console.error("Prisma delete error:", dbErr);
        return NextResponse.json({ error: dbErr?.message || "Failed to delete product" }, { status: 400 });
      }
    }

    await deleteStoreProduct(params.id);
    removeStoreCacheProduct(params.id);

    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/admin/products");

    if (!deletedFromDb) {
      // Even if only deleted from store-data, return success
    }

    return NextResponse.json({ success: true, message: "Product deleted successfully" });
  } catch (error: any) {
    console.error("Delete product error:", error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
