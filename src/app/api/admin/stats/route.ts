import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { getStoreProducts } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSession();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
      const totalOrders = await prisma.order.count();
      const totalProducts = await prisma.product.count();
      const totalCustomers = await prisma.user.count({ where: { role: "CUSTOMER" } });

      const pendingPayments = await prisma.order.count({
        where: { paymentStatus: "PENDING_VERIFICATION" },
      });

      const lowStockProducts = await prisma.product.count({
        where: { stock: { lte: 3 } },
      });

      const revenueAggregate = await prisma.order.aggregate({
        _sum: { total: true },
        where: { orderStatus: { not: "CANCELLED" } },
      });

      const recentOrders = await prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: { items: true },
      });

      return NextResponse.json({
        revenue: revenueAggregate._sum.total || 0,
        totalOrders,
        totalProducts,
        totalCustomers,
        pendingPayments,
        lowStockCount: lowStockProducts,
        recentOrders,
      });
    } catch (dbErr) {
      const fallbackProducts = await getStoreProducts({ includeUnpublished: true }).catch(() => []);
      return NextResponse.json({
        revenue: 0,
        totalOrders: 0,
        totalProducts: fallbackProducts.length,
        totalCustomers: 0,
        pendingPayments: 0,
        lowStockCount: fallbackProducts.filter((p) => p.stock <= 3).length,
        recentOrders: [],
      });
    }
  } catch (error: any) {
    console.error("Admin stats error:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
