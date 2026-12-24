export type ProductRole = "top" | "bottom" | "layer";

export type Product = {
  id: string;
  name: string;
  category: string;
  role: ProductRole;
  price: number;
  image: string;
  alt: string;
  tag: string;
};

// Keep this catalogue grounded in the products currently shown by Urban Theory.
export const products: Product[] = [
  {
    id: "everyday-oxford",
    name: "The Everyday Oxford",
    category: "SHIRTS",
    role: "top",
    price: 1899,
    image: "/images/product-everyday-oxford.jpg",
    alt: "The Everyday Oxford shirt styled on a South Asian male model",
    tag: "BESTSELLER",
  },
  {
    id: "relaxed-linen-shirt",
    name: "Relaxed Linen Shirt",
    category: "SHIRTS",
    role: "top",
    price: 2199,
    image: "/images/product-relaxed-linen-shirt.jpg",
    alt: "Relaxed linen shirt in natural light",
    tag: "NEW ARRIVAL",
  },
  {
    id: "tailored-essential-trousers",
    name: "Tailored Essential Trousers",
    category: "TROUSERS",
    role: "bottom",
    price: 2499,
    image: "/images/product-tailored-trousers.jpg",
    alt: "Tailored essential trousers with a clean contemporary fit",
    tag: "POPULAR",
  },
  {
    id: "modern-overshirt",
    name: "The Modern Overshirt",
    category: "OUTERWEAR",
    role: "layer",
    price: 2799,
    image: "/images/product-modern-overshirt.jpg",
    alt: "The Modern Overshirt layered over a neutral outfit",
    tag: "LIMITED EDITION",
  },
];

export const formatPrice = (amount: number) =>
  `₹${amount.toLocaleString("en-IN")}`;
