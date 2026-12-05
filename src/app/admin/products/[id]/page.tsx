"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Upload, X, ArrowLeft, Check, AlertCircle, Sparkles, Gem, Flower2, Flame } from "lucide-react";
import Link from "next/link";
import { compressImageClient } from "@/lib/image-compress";

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [universe, setUniverse] = useState<"JEWELRY" | "BEAUTY_SKIN_HAIR">("BEAUTY_SKIN_HAIR");
  const [categories, setCategories] = useState<any[]>([]);
  const [categoryName, setCategoryName] = useState("");
  const [price, setPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [isDeal, setIsDeal] = useState(false);
  const [dealBadge, setDealBadge] = useState("SPECIAL DEAL");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [stock, setStock] = useState("");
  const [sku, setSku] = useState("");
  const [brand, setBrand] = useState("VELOURA");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState("");

  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!productId) return;
    fetch(`/api/admin/products/${productId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Product not found");
        }
        return data;
      })
      .then((data) => {
        if (data.product) {
          const p = data.product;
          setName(p.name || "");
          setUniverse(p.universe === "JEWELRY" ? "JEWELRY" : "BEAUTY_SKIN_HAIR");
          setCategoryName(p.category?.name || "");
          setPrice(p.price?.toString() || "");
          setSalePrice(p.salePrice?.toString() || "");
          setIsDeal(Boolean(p.isDeal || (p.salePrice && p.salePrice < p.price)));
          setDealBadge(p.dealBadge || "SPECIAL DEAL");
          setIsFeatured(Boolean(p.isFeatured));
          setIsPublished(p.isPublished !== false);
          setStock(p.stock?.toString() || "10");
          setSku(p.sku || "");
          setBrand(p.brand || "VELOURA");
          setDescription(p.description || "");
          setTags(Array.isArray(p.tags) ? p.tags.join(", ") : "");
          setImages(p.images?.map((img: any) => img.url) || []);
        } else {
          setError("Product not found");
        }
      })
      .catch((err) => setError(err.message || "Failed to load product"))
      .finally(() => setLoading(false));
  }, [productId]);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        let res = await fetch(`/api/admin/categories?universe=${universe}`);
        if (!res.ok) {
          res = await fetch(`/api/store/categories?universe=${universe}`);
        }
        const data = await res.json();
        if (data.categories && data.categories.length > 0) {
          setCategories(data.categories);
          setCategoryName((prev) =>
            prev && data.categories.some((c: any) => c.name === prev)
              ? prev
              : prev || data.categories[0].name
          );
        }
      } catch {
        // Ignore
      }
    };
    loadCategories();
  }, [universe]);

  const handleAddImageUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newImageUrl.trim()) return;
    setImages((prev) => [...prev, newImageUrl.trim()]);
    setNewImageUrl("");
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError("");

    try {
      for (let i = 0; i < files.length; i++) {
        setUploadStatus(`Optimizing photo ${i + 1} of ${files.length}...`);

        const compressed = await compressImageClient(files[i], {
          maxWidth: 1280,
          maxHeight: 1280,
          quality: 0.82,
        });

        setUploadStatus(`Uploading photo ${i + 1} of ${files.length}...`);
        const formData = new FormData();
        formData.append("file", compressed);

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });

        const resText = await res.text();
        let data: any = {};
        try {
          data = JSON.parse(resText);
        } catch {
          if (res.status === 413 || resText.includes("Request Entity Too Large")) {
            throw new Error(`Photo "${files[i].name}" exceeds the server upload limit.`);
          }
          throw new Error(`Upload failed (${res.status}): ${resText.slice(0, 100)}`);
        }

        if (!res.ok) throw new Error(data.error || "Upload failed");
        if (data.url) {
          setImages((prev) => [...prev, data.url]);
        }
      }
    } catch (err: any) {
      setError(err.message || "Failed to upload image");
    } finally {
      setUploading(false);
      setUploadStatus("");
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccessMsg("");

    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          universe,
          categoryName,
          price,
          salePrice: salePrice ? salePrice : null,
          isDeal,
          dealBadge: isDeal ? dealBadge : undefined,
          isFeatured,
          isPublished,
          stock,
          sku,
          brand,
          description,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
          images,
        }),
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch {
        if (res.status === 413 || resText.includes("Request Entity Too Large")) {
          throw new Error("Photos total size is too large for Vercel 4.5MB limit. Please remove some photos or use smaller photos.");
        }
        throw new Error(`Server returned error (${res.status}): ${resText.slice(0, 100)}`);
      }

      if (!res.ok) throw new Error(data.error || "Failed to update product");

      setSuccessMsg("Product updated successfully! Visible across storefront.");
      setTimeout(() => {
        router.push("/admin/products");
      }, 1000);
    } catch (err: any) {
      setError(err.message || "Error saving product changes");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-xs uppercase tracking-widest text-[#C2185B]">
        Loading Atelier Product Details...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <span className="text-[10px] uppercase tracking-[0.3em] text-[#C2185B] font-semibold">
              Product Atelier CMS
            </span>
            <h1 className="font-serif text-2xl text-white">Edit Atelier Creation</h1>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-900/40 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-lg bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2 font-semibold">
          <Check className="w-4 h-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Wing / Universe Selector */}
        <div className="bg-[#1A1615] p-6 rounded-xl border border-white/10 space-y-3">
          <label className="text-xs uppercase tracking-wider text-zinc-400 font-bold block">
            Wing / Universe *
          </label>
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setUniverse("BEAUTY_SKIN_HAIR")}
              className={`p-4 rounded-xl border text-left transition-all flex items-center gap-3 ${
                universe === "BEAUTY_SKIN_HAIR"
                  ? "bg-[#E14D75]/20 border-[#E14D75] text-white shadow-sm"
                  : "bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10"
              }`}
            >
              <Flower2 className="w-6 h-6 text-[#E14D75]" />
              <div>
                <div className="text-xs font-bold text-white">Silk Skincare & Hair Wing</div>
                <div className="text-[10px] text-zinc-400">Facewashes, Serums, Argan Oils</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setUniverse("JEWELRY")}
              className={`p-4 rounded-xl border text-left transition-all flex items-center gap-3 ${
                universe === "JEWELRY"
                  ? "bg-[#C2185B]/20 border-[#C2185B] text-white shadow-sm"
                  : "bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10"
              }`}
            >
              <Gem className="w-6 h-6 text-[#C2185B]" />
              <div>
                <div className="text-xs font-bold text-white">Fine Jewellery Wing</div>
                <div className="text-[10px] text-zinc-400">Chokers, Kundan Sets, Rings</div>
              </div>
            </button>
          </div>
        </div>

        {/* Images section */}
        <div className="bg-[#1A1615] p-6 rounded-xl border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-xs uppercase tracking-wider text-[#C2185B] font-semibold block">
              Product Photography (Instant URLs or Upload)
            </label>
            {uploading && (
              <span className="text-[11px] text-[#E14D75] font-medium animate-pulse">
                {uploadStatus || "Uploading..."}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {images.map((img, idx) => (
              <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-white/10 group bg-black/40">
                <img src={img} alt="Product" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemoveImage(idx)}
                  className="absolute top-1.5 right-1.5 p-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Remove"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            <label className="aspect-square rounded-lg border-2 border-dashed border-white/20 hover:border-[#C2185B] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white">
              <Upload className="w-5 h-5" />
              <span className="text-[10px] uppercase tracking-wider">
                {uploading ? "Uploading..." : "Upload File"}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={uploading}
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <input
              type="url"
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              placeholder="Or paste direct image URL (https://...)"
              className="flex-1 px-3.5 py-2 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-[#C2185B]"
            />
            <button
              type="button"
              onClick={handleAddImageUrl}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg"
            >
              Add URL
            </button>
          </div>
        </div>

        {/* Pricing, Category & Details */}
        <div className="bg-[#1A1615] p-6 rounded-xl border border-white/10 space-y-4">
          <div className="space-y-1">
            <label className="text-xs uppercase tracking-wider text-zinc-400">Product Title *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#C2185B]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs uppercase tracking-wider text-zinc-400">Category *</label>
            <select
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#C2185B]"
            >
              {categoryName && !categories.some((c) => c.name === categoryName) && (
                <option value={categoryName} className="bg-[#1A1615]">
                  {categoryName}
                </option>
              )}
              {categories.map((c) => (
                <option key={c.id} value={c.name} className="bg-[#1A1615]">
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs uppercase tracking-wider text-zinc-400">Regular Price (Rs.) *</label>
              <input
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#C2185B]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs uppercase tracking-wider text-zinc-400">Sale Offer Price (Rs.)</label>
              <input
                type="number"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="Optional discount"
                className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#C2185B]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs uppercase tracking-wider text-zinc-400">Inventory Units *</label>
              <input
                type="number"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#C2185B]"
              />
            </div>
          </div>

          {/* Visibility & Deal Controls */}
          <div className="p-4 rounded-xl bg-black/30 border border-white/10 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <label className="text-zinc-300 font-semibold flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#FF4D8D]" />
                <span>Special Deal / Flash Drop Offer</span>
              </label>
              <input
                type="checkbox"
                checked={isDeal}
                onChange={(e) => setIsDeal(e.target.checked)}
                className="w-4 h-4 accent-[#C2185B] cursor-pointer"
              />
            </div>

            {isDeal && (
              <div className="space-y-1">
                <label className="text-zinc-400 uppercase tracking-wider text-[10px]">Deal Badge Label</label>
                <input
                  type="text"
                  value={dealBadge}
                  onChange={(e) => setDealBadge(e.target.value)}
                  placeholder="SPECIAL DEAL"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-white text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <label className="text-zinc-300 font-semibold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#E14D75]" />
                <span>Feature on Front Screen</span>
              </label>
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#C2185B] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <label className="text-zinc-300 font-semibold">Published (Live on Storefront)</label>
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="w-4 h-4 accent-[#C2185B] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs uppercase tracking-wider text-zinc-400">SKU Code</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#C2185B]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs uppercase tracking-wider text-zinc-400">Brand Designation</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#C2185B]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs uppercase tracking-wider text-zinc-400">Editorial Description *</label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-xs leading-relaxed focus:outline-none focus:border-[#C2185B]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs uppercase tracking-wider text-zinc-400">Search & Tag Keywords</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. Jewelry, 18k Gold, Makeup, Bestseller"
              className="w-full px-4 py-3 rounded-lg bg-black/40 border border-white/10 text-white text-xs focus:outline-none focus:border-[#C2185B]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full py-4 bg-gradient-to-r from-[#8E1B3B] to-[#C2185B] hover:brightness-110 text-white font-bold uppercase tracking-[0.2em] rounded-xl transition-all shadow-xl flex items-center justify-center gap-2 text-xs disabled:opacity-50"
        >
          {saving ? "Saving Changes to Atelier..." : "Save & Update Product"}
        </button>
      </form>
    </div>
  );
}
