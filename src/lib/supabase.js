import { createClient } from '@supabase/supabase-js';
import { PRODUCTS as FALLBACK_PRODUCTS } from '../data/products';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://slqlcbunigxchefasznq.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * DEFAULT MAIN CATEGORIES
 */
export const DEFAULT_CATEGORIES = [
  { id: 'cat-full-sleeves', name: 'FULL SLEEVES', slug: 'full-sleeves', description: 'Long sleeve tactical & lifestyle football kits.' },
  { id: 'cat-half-sleeves', name: 'HALF SLEEVES', slug: 'half-sleeves', description: 'Classic matchday & heritage half sleeve shirts.' },
  { id: 'cat-oversized-t', name: 'OVERSIZED T', slug: 'oversized-t', description: 'Heavyweight boxy streetwear football jerseys.' },
  { id: 'cat-tshirts', name: 'TSHIRTS', slug: 'tshirts', description: 'Minimal football warmup & graphic lifestyle tees.' },
  { id: 'cat-new-era', name: 'NEW ERA', slug: 'new-era', description: 'Contemporary football culture & next-generation jerseys.' },
  { id: 'cat-bibs', name: 'BIBS', slug: 'bibs', description: 'Official training bibs and scrimmage pinnies.' },
  { id: 'cat-shorts', name: 'SHORTS', slug: 'shorts', description: 'Matchday and training shorts engineered for performance.' },
  { id: 'cat-kids', name: 'KIDS', slug: 'kids', description: 'Youth & junior matchday kits for future champions.' },
];

/**
 * DEFAULT VENDORS (Zero vendor fallback for clean production)
 */
export const DEFAULT_VENDORS = [];

/**
 * Normalizes product data from Supabase snake_case to frontend camelCase
 */
export function normalizeProduct(row) {
  if (!row) return null;
  
  // Extract primary & secondary colors cleanly
  let primary = row.primary_color || '';
  let secondary = row.secondary_color || '';
  if (!primary && row.color) {
    if (row.color.includes('/')) {
      const parts = row.color.split('/');
      primary = parts[0]?.trim() || '';
      secondary = parts[1]?.trim() || '';
    } else if (row.color !== '-- No Color --') {
      primary = row.color;
    }
  }

  // Extract multi-categories array safely
  let categoriesArr = [];
  if (Array.isArray(row.categories) && row.categories.length > 0) {
    categoriesArr = row.categories;
  } else if (row.category) {
    categoriesArr = [row.category];
    if (row.secondary_category && !categoriesArr.includes(row.secondary_category)) {
      categoriesArr.push(row.secondary_category);
    }
  }

  // Extract custom or standard sizes safely
  let sizesArr = [];
  if (Array.isArray(row.sizes) && row.sizes.length > 0) {
    sizesArr = row.sizes;
  } else if (row.stock_per_size && typeof row.stock_per_size === 'object' && Object.keys(row.stock_per_size).length > 0) {
    sizesArr = Object.keys(row.stock_per_size);
  } else {
    sizesArr = ['S', 'M', 'L', 'XL', '2XL'];
  }

  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    original_price: row.original_price ? Number(row.original_price) : undefined,
    category: row.category || categoriesArr[0] || 'HALF SLEEVES',
    categories: categoriesArr,
    secondaryCategory: row.secondary_category || row.secondaryCategory,
    badge: row.badge,
    color: row.color || [primary, secondary].filter(Boolean).join(' / '),
    primaryColor: primary,
    secondaryColor: secondary,
    sizes: sizesArr,
    stock_per_size: row.stock_per_size || {},
    images: Array.isArray(row.images) && row.images.length > 0
      ? row.images
      : ['/images/placeholder-jersey.jpg'],
    player: row.player || '',
    team: row.team || '',
    year: row.year || '',
    version: row.version || '',
    kit_type: row.kit_type || row.kitType || '',
    country: row.country || '',
    edition: row.edition || '',
    material: row.material || '',
    isBestSeller: Boolean(row.is_best_seller ?? row.isBestSeller),
    featured: Boolean(row.featured),
    description: row.description || '',
    // Vendor and stock management
    vendorId: row.vendor_id || '',
    vendorPrice: row.vendor_price !== null && row.vendor_price !== undefined ? Number(row.vendor_price) : undefined,
    minStockAlert: row.min_stock_alert !== null && row.min_stock_alert !== undefined ? Number(row.min_stock_alert) : 5,
    created_at: row.created_at,
  };
}

/**
 * Fetches all products. If Supabase is connected, queries public.products.
 * Otherwise gracefully returns the local mock/seed database.
 */
export async function getProducts() {
  if (!supabase) {
    return FALLBACK_PRODUCTS;
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase query error, falling back to local dataset:', error.message);
      return FALLBACK_PRODUCTS;
    }

    return Array.isArray(data) ? data.map(normalizeProduct) : [];
  } catch (err) {
    console.error('Failed to fetch from Supabase:', err);
    return FALLBACK_PRODUCTS;
  }
}

/**
 * Uploads an image file to Supabase Storage bucket 'products'
 * Returns the public URL string
 */
export async function uploadProductImage(file, productId = 'general') {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please add NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env.local file.');
  }

  const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const filePath = `${productId}/${uniqueSuffix}_${cleanFileName}`;

  const { data, error } = await supabase.storage
    .from('products')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (error) {
    throw error;
  }

  const { data: publicUrlData } = supabase.storage
    .from('products')
    .getPublicUrl(data.path);

  return publicUrlData.publicUrl;
}

/**
 * Adds a new product to Supabase
 */
export async function createProduct(productData) {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please add NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env.local file.');
  }

  const primary = productData.primaryColor || null;
  const secondary = productData.secondaryColor || null;
  const combinedColor = [primary, secondary].filter(Boolean).join(' / ') || productData.color || null;

  const cats = Array.isArray(productData.categories) && productData.categories.length > 0
    ? productData.categories
    : [productData.category].filter(Boolean);

  const mainCategory = cats[0] || productData.category || 'HALF SLEEVES';

  const productSizes = Array.isArray(productData.sizes) && productData.sizes.length > 0
    ? productData.sizes
    : (productData.stock_per_size && Object.keys(productData.stock_per_size).length > 0
        ? Object.keys(productData.stock_per_size)
        : ['S', 'M', 'L', 'XL', '2XL']);

  const payload = {
    name: productData.name,
    price: Number(productData.price),
    original_price: productData.original_price ? Number(productData.original_price) : null,
    category: mainCategory,
    categories: cats,
    secondary_category: cats[1] || productData.secondaryCategory || null,
    badge: productData.badge || null,
    color: combinedColor,
    primary_color: primary,
    secondary_color: secondary,
    sizes: productSizes,
    stock_per_size: productData.stock_per_size || {},
    images: productData.images || [],
    player: productData.player || null,
    team: productData.team || null,
    year: productData.year || null,
    version: productData.version || null,
    kit_type: productData.kit_type || productData.kitType || null,
    country: productData.country || null,
    edition: productData.edition || null,
    material: productData.material || null,
    is_best_seller: Boolean(productData.isBestSeller),
    featured: Boolean(productData.featured),
    description: productData.description || null,
    vendor_id: productData.vendorId || null,
    vendor_price: productData.vendorPrice !== undefined && productData.vendorPrice !== '' ? Number(productData.vendorPrice) : null,
    min_stock_alert: productData.minStockAlert !== undefined && productData.minStockAlert !== '' ? Number(productData.minStockAlert) : 5,
  };

  const { data, error } = await supabase
    .from('products')
    .insert([payload])
    .select()
    .single();

  if (error) throw error;
  return normalizeProduct(data);
}

/**
 * Updates an existing product in Supabase
 */
export async function updateProduct(id, productData) {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please add NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env.local file.');
  }

  const primary = productData.primaryColor || null;
  const secondary = productData.secondaryColor || null;
  const combinedColor = [primary, secondary].filter(Boolean).join(' / ') || productData.color || null;

  const cats = Array.isArray(productData.categories) && productData.categories.length > 0
    ? productData.categories
    : [productData.category].filter(Boolean);

  const mainCategory = cats[0] || productData.category || 'HALF SLEEVES';

  const productSizes = Array.isArray(productData.sizes) && productData.sizes.length > 0
    ? productData.sizes
    : (productData.stock_per_size && Object.keys(productData.stock_per_size).length > 0
        ? Object.keys(productData.stock_per_size)
        : ['S', 'M', 'L', 'XL', '2XL']);

  const payload = {
    name: productData.name,
    price: Number(productData.price),
    original_price: productData.original_price ? Number(productData.original_price) : null,
    category: mainCategory,
    categories: cats,
    secondary_category: cats[1] || productData.secondaryCategory || null,
    badge: productData.badge || null,
    color: combinedColor,
    primary_color: primary,
    secondary_color: secondary,
    sizes: productSizes,
    stock_per_size: productData.stock_per_size || {},
    images: productData.images || [],
    player: productData.player || null,
    team: productData.team || null,
    year: productData.year || null,
    version: productData.version || null,
    kit_type: productData.kit_type || productData.kitType || null,
    country: productData.country || null,
    edition: productData.edition || null,
    material: productData.material || null,
    is_best_seller: Boolean(productData.isBestSeller),
    featured: Boolean(productData.featured),
    description: productData.description || null,
    vendor_id: productData.vendorId || null,
    vendor_price: productData.vendorPrice !== undefined && productData.vendorPrice !== '' ? Number(productData.vendorPrice) : null,
    min_stock_alert: productData.minStockAlert !== undefined && productData.minStockAlert !== '' ? Number(productData.minStockAlert) : 5,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('products')
    .update(payload)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return normalizeProduct(data);
}

/**
 * Deletes a product from Supabase
 */
export async function deleteProduct(id) {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please add NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env.local file.');
  }

  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', id);

  if (error) throw error;
  return true;
}

/**
 * ===================================================================
 * CATEGORIES MANAGEMENT
 * ===================================================================
 */
export async function getCategories() {
  // Always query live Supabase database first so localhost and hosted site stay 100% in sync
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('name', { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('jerseyhut_categories', JSON.stringify(data));
        }
        return data;
      }
      if (error) {
        console.warn('Supabase getCategories query notice:', error.message);
      }
    } catch (err) {
      console.warn('Could not fetch categories from Supabase, checking cache/defaults:', err?.message || err);
    }
  }

  // Graceful offline fallback to localStorage
  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem('jerseyhut_categories');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
  }

  return DEFAULT_CATEGORIES;
}

export async function createCategory(catData) {
  const slug = catData.slug || catData.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const payload = {
    name: catData.name.trim().toUpperCase(),
    slug,
    description: catData.description || null,
  };

  let result = null;
  if (!supabase) {
    result = { ...payload, id: 'cat-' + Date.now() };
    if (typeof window !== 'undefined') {
      const current = await getCategories();
      const updated = [...current, result];
      localStorage.setItem('jerseyhut_categories', JSON.stringify(updated));
    }
  } else {
    const { data, error } = await supabase
      .from('categories')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    result = data;

    if (typeof window !== 'undefined') {
      const current = await getCategories();
      const updated = [...current.filter(c => c.name !== data.name), data];
      localStorage.setItem('jerseyhut_categories', JSON.stringify(updated));
    }
  }

  // Clear category covers cache so newly added category immediately appears in covers & homepage
  if (typeof window !== 'undefined') {
    localStorage.removeItem('jerseyhut_category_covers');
    window.dispatchEvent(new CustomEvent('jerseyhut_categories_updated'));
  }

  return result;
}

export async function deleteCategory(id) {
  if (typeof window !== 'undefined') {
    const current = await getCategories();
    const updated = current.filter(c => c.id !== id);
    localStorage.setItem('jerseyhut_categories', JSON.stringify(updated));
    localStorage.removeItem('jerseyhut_category_covers');
    window.dispatchEvent(new CustomEvent('jerseyhut_categories_updated'));
  }

  if (!supabase) return true;

  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id);

  if (error) throw error;
  return true;
}

/**
 * ===================================================================
 * VENDORS MANAGEMENT
 * ===================================================================
 */
export async function getVendors() {
  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem('jerseyhut_vendors');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(v => v.id !== 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d' && v.name !== 'Apex Jersey Manufacturers');
          if (cleaned.length !== parsed.length) {
            localStorage.setItem('jerseyhut_vendors', JSON.stringify(cleaned));
          }
          return cleaned;
        }
      } catch (e) {}
    }
  }

  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('vendors')
      .select('*')
      .order('name', { ascending: true });

    if (!error && Array.isArray(data)) {
      const cleaned = data
        .filter(v => v.name !== 'Apex Jersey Manufacturers' && v.id !== 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d')
        .map(v => ({
          ...v,
          min_order_quantity: v.min_order_quantity !== undefined && v.min_order_quantity !== null ? Number(v.min_order_quantity) : 10
        }));
      if (typeof window !== 'undefined') {
        localStorage.setItem('jerseyhut_vendors', JSON.stringify(cleaned));
      }
      return cleaned;
    }
  } catch (err) {
    console.warn('Could not fetch vendors from Supabase:', err.message);
  }

  return [];
}

export async function createVendor(vendorData) {
  const payload = {
    name: vendorData.name.trim(),
    min_order_quantity: vendorData.min_order_quantity !== undefined && vendorData.min_order_quantity !== '' ? Number(vendorData.min_order_quantity) : 10,
    contact_person: vendorData.contact_person || vendorData.contactPerson || null,
    phone: vendorData.phone || null,
    email: vendorData.email || null,
    notes: vendorData.notes || null,
  };

  if (!supabase) {
    const mock = { ...payload, id: 'v-' + Date.now(), created_at: new Date().toISOString() };
    if (typeof window !== 'undefined') {
      const current = await getVendors();
      const updated = [...current, mock];
      localStorage.setItem('jerseyhut_vendors', JSON.stringify(updated));
    }
    return mock;
  }

  const { data, error } = await supabase
    .from('vendors')
    .insert([payload])
    .select()
    .single();

  if (error) throw error;

  if (typeof window !== 'undefined') {
    const current = await getVendors();
    const updated = [...current.filter(v => v.id !== data.id), data];
    localStorage.setItem('jerseyhut_vendors', JSON.stringify(updated));
  }

  return data;
}

export async function updateVendor(id, vendorData) {
  const payload = {
    name: vendorData.name.trim(),
    min_order_quantity: vendorData.min_order_quantity !== undefined && vendorData.min_order_quantity !== '' ? Number(vendorData.min_order_quantity) : 10,
    contact_person: vendorData.contact_person || vendorData.contactPerson || null,
    phone: vendorData.phone || null,
    email: vendorData.email || null,
    notes: vendorData.notes || null,
    updated_at: new Date().toISOString(),
  };

  if (!supabase) {
    if (typeof window !== 'undefined') {
      const current = await getVendors();
      const updated = current.map(v => v.id === id ? { ...v, ...payload } : v);
      localStorage.setItem('jerseyhut_vendors', JSON.stringify(updated));
    }
    return { id, ...payload };
  }

  const { data, error } = await supabase
    .from('vendors')
    .update(payload)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  if (typeof window !== 'undefined') {
    const current = await getVendors();
    const updated = current.map(v => v.id === id ? data : v);
    localStorage.setItem('jerseyhut_vendors', JSON.stringify(updated));
  }

  return data;
}

/**
 * Decrements stock_per_size for purchased items
 * items: array of { product: { id }, size: string, quantity: number }
 */
export async function decrementProductStock(items) {
  if (!items || items.length === 0 || !supabase) return;
  for (const item of items) {
    try {
      const pId = item.product?.id || item.id;
      const size = item.size || 'M';
      const qty = item.quantity || 1;
      if (!pId) continue;

      const { data: prod, error } = await supabase
        .from('products')
        .select('stock_per_size')
        .eq('id', pId)
        .single();

      if (!error && prod && prod.stock_per_size) {
        const currentStock = { ...prod.stock_per_size };
        const currentQty = Number(currentStock[size]) || 0;
        currentStock[size] = Math.max(0, currentQty - qty);

        await supabase
          .from('products')
          .update({ stock_per_size: currentStock, updated_at: new Date().toISOString() })
          .eq('id', pId);
      }
    } catch (e) {
      console.warn('Failed to decrement product stock:', e);
    }
  }
}

export async function deleteVendor(id) {
  if (typeof window !== 'undefined') {
    const current = await getVendors();
    const updated = current.filter(v => v.id !== id);
    localStorage.setItem('jerseyhut_vendors', JSON.stringify(updated));
  }

  if (!supabase) return true;

  const { error } = await supabase
    .from('vendors')
    .delete()
    .eq('id', id);

  if (error) throw error;
  return true;
}

/**
 * ===================================================================
 * SITE BANNERS & COVER IMAGES (HOME HERO & CATEGORY COVERS)
 * ===================================================================
 */

export const DEFAULT_HERO_BANNER = {
  id: 'hero',
  image_url: '/images/hero.jpg',
  brand_tag: 'MATCHDAY',
  season_tag: 'SEASON 2026',
  title: 'ROAD\nTO\nGLORY',
  subtitle: 'FOOTBALL. CULTURE. IDENTITY.',
  explore_link: '/collections/half-sleeves',
  explore_text: 'EXPLORE NOW',
  shop_link: '/collections/full-sleeves',
  shop_text: 'SHOP JERSEYS',
};

export const DEFAULT_CATEGORY_COVERS = [
  {
    id: 'cover_full_sleeves',
    category_id: 'full-sleeves',
    name: 'FULL SLEEVES',
    path: '/collections/full-sleeves',
    image_url: '/images/category-full-sleeves.jpg',
    description: 'Long sleeve tactical & lifestyle football kits.',
  },
  {
    id: 'cover_half_sleeves',
    category_id: 'half-sleeves',
    name: 'HALF SLEEVES',
    path: '/collections/half-sleeves',
    image_url: '/images/category-half-sleeves.jpg',
    description: 'Classic matchday & heritage half sleeve shirts.',
  },
  {
    id: 'cover_oversized',
    category_id: 'oversized',
    name: 'OVERSIZED T',
    path: '/collections/oversized',
    image_url: '/images/category-oversized.jpg',
    description: 'Heavyweight boxy streetwear football jerseys.',
  },
  {
    id: 'cover_tshirts',
    category_id: 'tshirts',
    name: 'TSHIRTS',
    path: '/collections/tshirts',
    image_url: '/images/category-tshirts.jpg',
    description: 'Minimal football warmup & graphic lifestyle tees.',
  },
];

export async function uploadBannerImage(file, bannerKey = 'hero') {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
  const filePath = `banners/${bannerKey}_${Date.now()}_${cleanFileName}`;

  const { data, error } = await supabase.storage
    .from('products')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (error) throw error;

  const { data: publicUrlData } = supabase.storage
    .from('products')
    .getPublicUrl(data.path);

  return publicUrlData.publicUrl;
}

export async function getHeroBanner() {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('site_banners')
        .select('*')
        .eq('id', 'hero')
        .maybeSingle();

      if (!error && data) {
        const banner = {
          id: data.id,
          image_url: data.image_url || DEFAULT_HERO_BANNER.image_url,
          brand_tag: data.tagline || DEFAULT_HERO_BANNER.brand_tag,
          season_tag: data.meta?.season_tag || DEFAULT_HERO_BANNER.season_tag,
          title: data.title || DEFAULT_HERO_BANNER.title,
          subtitle: data.subtitle || DEFAULT_HERO_BANNER.subtitle,
          explore_link: data.link_url || DEFAULT_HERO_BANNER.explore_link,
          explore_text: data.meta?.explore_text || DEFAULT_HERO_BANNER.explore_text,
          shop_link: data.meta?.shop_link || DEFAULT_HERO_BANNER.shop_link,
          shop_text: data.meta?.shop_text || DEFAULT_HERO_BANNER.shop_text,
        };
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('jerseyhut_hero_banner', JSON.stringify(banner));
          } catch (e) {}
        }
        return banner;
      }
    } catch (err) {
      console.warn('Could not fetch hero banner from Supabase:', err);
    }
  }

  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem('jerseyhut_hero_banner');
    if (cached) {
      try { return JSON.parse(cached); } catch (e) {}
    }
  }

  return DEFAULT_HERO_BANNER;
}

export async function saveHeroBanner(bannerData) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('jerseyhut_hero_banner', JSON.stringify(bannerData));
    } catch (e) {}
  }

  if (supabase) {
    const payload = {
      id: 'hero',
      title: bannerData.title,
      subtitle: bannerData.subtitle,
      tagline: bannerData.brand_tag,
      image_url: bannerData.image_url,
      link_url: bannerData.explore_link,
      meta: {
        season_tag: bannerData.season_tag,
        explore_text: bannerData.explore_text,
        shop_link: bannerData.shop_link,
        shop_text: bannerData.shop_text,
      },
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('site_banners')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      throw new Error(error.message || 'Failed to save hero banner to Supabase');
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('jerseyhut_hero_updated'));
  }

  return bannerData;
}

export async function getCategoryCovers() {
  const allCategories = await getCategories();

  // Create base covers ensuring every active category has a cover card definition
  const baseCovers = allCategories.map(cat => {
    const slug = cat.slug || cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const existingDefault = DEFAULT_CATEGORY_COVERS.find(
      def => def.category_id === slug || 
             def.name.toUpperCase() === cat.name.toUpperCase() ||
             (cat.name === 'OVERSIZED T' && def.id === 'cover_oversized')
    );

    if (existingDefault) {
      return {
        ...existingDefault,
        name: cat.name,
      };
    }

    const coverId = `cover_${slug.replace(/-/g, '_')}`;
    const coverPath = `/collections/${slug}`;
    return {
      id: coverId,
      category_id: slug,
      name: cat.name,
      path: coverPath,
      image_url: '/images/hero.jpg',
      description: cat.description || `Curated collection of ${cat.name} jerseys.`,
    };
  });

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('site_banners')
        .select('*')
        .like('id', 'cover_%');

      if (!error && Array.isArray(data)) {
        const merged = baseCovers.map(def => {
          const found = data.find(d => d.id === def.id || d.id === `cover_${def.category_id?.replace(/-/g, '_')}`);
          if (!found) return def;
          return {
            ...def,
            image_url: found.image_url || def.image_url,
            name: found.title || def.name,
            description: found.description || def.description,
            path: found.link_url || def.path,
          };
        });

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('jerseyhut_category_covers', JSON.stringify(merged));
          } catch (e) {}
        }
        return merged;
      }
    } catch (err) {
      console.warn('Could not fetch category covers from Supabase:', err);
    }
  }

  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem('jerseyhut_category_covers');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return baseCovers.map(base => {
            const found = parsed.find(p => p.id === base.id || p.category_id === base.category_id);
            return found ? { ...base, ...found } : base;
          });
        }
      } catch (e) {}
    }
  }

  return baseCovers;
}

export async function saveCategoryCovers(covers) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('jerseyhut_category_covers', JSON.stringify(covers));
    } catch (e) {}
  }

  if (supabase) {
    const payloads = covers.map(c => ({
      id: c.id,
      title: c.name,
      description: c.description,
      image_url: c.image_url,
      link_url: c.path,
      updated_at: new Date().toISOString(),
    }));

    const { error } = await supabase
      .from('site_banners')
      .upsert(payloads, { onConflict: 'id' });

    if (error) {
      throw new Error(error.message || 'Failed to save category covers to Supabase');
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('jerseyhut_categories_updated'));
  }

  return covers;
}

/**
 * Fetch customer orders from Supabase (defaults to only verified paid Razorpay orders)
 */
export async function getOrders(options = {}) {
  const { onlyPaid = true } = typeof options === 'boolean' ? { onlyPaid: options } : options;
  if (supabase) {
    try {
      let query = supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (onlyPaid) {
        query = query.eq('payment_status', 'paid');
      }

      const { data, error } = await query;

      if (!error && Array.isArray(data)) {
        return data;
      }
      if (error) {
        console.warn('Supabase getOrders query notice:', error.message);
      }
    } catch (err) {
      console.warn('Could not fetch orders from Supabase (quota or connection):', err);
    }
  }

  return [];
}

/**
 * Update an order's status (e.g. 'shipped', 'delivered', 'cancelled')
 */
export async function updateOrderStatus(orderId, newStatus) {
  if (!supabase || !orderId) return false;
  try {
    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus })
      .eq('id', orderId);

    return !error;
  } catch (err) {
    console.warn('Failed to update order status:', err);
    return false;
  }
}

