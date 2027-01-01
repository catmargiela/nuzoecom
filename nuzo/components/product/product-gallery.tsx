"use client";

import { useState } from "react";
import type { ShopImage } from "@/lib/catalog/types";
import { useChoiceSelection } from "./choice-selection";
import { ProductPhoto } from "./product-photo";

interface ProductGalleryProps {
  name: string;
}

const keyOf = (image: ShopImage): string => (typeof image === "string" ? image : image.src);

interface GalleryViewProps {
  images: readonly ShopImage[];
  alt: string;
}

function GalleryView({ images, alt }: GalleryViewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = images[activeIndex] ?? images[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-[5/4] overflow-hidden rounded-[4px] bg-blush">
        <ProductPhoto
          key={current ? keyOf(current) : undefined}
          src={current}
          alt={alt}
          preload
          sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
          className="animate-fade-in object-cover"
        />
      </div>
      {images.length > 1 && (
        <ul className="flex flex-wrap gap-3">
          {images.map((image, index) => (
            <li key={`${index}-${keyOf(image)}`}>
              <button
                type="button"
                aria-label={`Afficher la photo ${index + 1} : ${alt}`}
                aria-pressed={index === activeIndex}
                onClick={() => setActiveIndex(index)}
                className={`relative block size-20 overflow-hidden rounded-[3px] border-2 transition-colors ${
                  index === activeIndex ? "border-mauve" : "border-transparent hover:border-line"
                }`}
              >
                <ProductPhoto src={image} alt="" sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Photos of the picked version; picking another one shows its first photo. */
export function ProductGallery({ name }: ProductGalleryProps) {
  const { choice } = useChoiceSelection();
  return <GalleryView key={choice.id} images={choice.images} alt={choice.name ? `${name}, ${choice.name}` : name} />;
}
