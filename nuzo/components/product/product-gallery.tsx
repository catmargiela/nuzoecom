"use client";

import Image from "next/image";
import { useState } from "react";
import { COLORS } from "@/lib/catalog/colors";
import type { ColorGallery } from "@/lib/catalog/gallery";
import type { Gallery } from "@/lib/catalog/types";
import { useColorSelection } from "./color-selection";

interface ProductGalleryProps {
  /** One gallery per colour, in the product's colour order. */
  galleries: readonly [ColorGallery, ...ColorGallery[]];
  name: string;
}

interface GalleryViewProps {
  images: Gallery;
  alt: string;
}

function GalleryView({ images, alt }: GalleryViewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = images[activeIndex] ?? images[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-[5/4] overflow-hidden rounded-[4px] bg-blush">
        <Image
          key={current.src}
          src={current}
          alt={alt}
          fill
          preload
          placeholder="blur"
          sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
          className="animate-fade-in object-cover"
        />
      </div>
      {images.length > 1 && (
        <ul className="flex gap-3">
          {images.map((image, index) => (
            <li key={image.src}>
              <button
                type="button"
                aria-label={`Afficher la photo ${index + 1} : ${alt}`}
                aria-pressed={index === activeIndex}
                onClick={() => setActiveIndex(index)}
                className={`relative block size-20 overflow-hidden rounded-[3px] border-2 transition-colors ${
                  index === activeIndex ? "border-mauve" : "border-transparent hover:border-line"
                }`}
              >
                <Image src={image} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Product photos of the colour picked in the swatches; switching colour shows its first photo. */
export function ProductGallery({ galleries, name }: ProductGalleryProps) {
  const { colorId } = useColorSelection();
  const gallery = galleries.find((entry) => entry.colorId === colorId) ?? galleries[0];

  return (
    <GalleryView
      key={gallery.colorId}
      images={gallery.images}
      alt={`${name}, coloris ${COLORS[gallery.colorId].name}`}
    />
  );
}
