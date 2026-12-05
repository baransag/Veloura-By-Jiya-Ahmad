import { NextRequest, NextResponse } from "next/server";
import { getStoreProductBySlugOrId } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const product = await getStoreProductBySlugOrId(params.slug);

    if (!product || !product.isPublished) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch product" }, { status: 500 });
  }
}
