import { findAnyProduct } from "@/lib/catalog/live";
import { ProductPhoto } from "../product/product-photo";
import { BagIcon } from "../ui/icons";

interface OrderItemPhotoProps {
  slug: string;
  colorId: string;
  quantity: number;
  className?: string;
}

/** Photo of an ordered product in its colour, with the quantity when above one. Decorative: the name is written beside it. */
export async function OrderItemPhoto({ slug, colorId, quantity, className = "min-w-0 max-w-20 flex-1" }: OrderItemPhotoProps) {
  const product = await findAnyProduct(slug);
  const photo = product?.choices.find((choice) => choice.id === colorId)?.images[0] ?? product?.image;
  return (
    <span aria-hidden="true" className={`relative block aspect-square ${className}`}>
      <span className="relative flex size-full items-center justify-center overflow-hidden rounded-[4px] border border-line/70 bg-blush">
        {photo ? (
          <ProductPhoto src={photo} alt="" sizes="96px" />
        ) : (
          <BagIcon className="text-2xl text-ink-soft" />
        )}
      </span>
      {quantity > 1 ? (
        <span className="absolute -top-2 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-mauve px-1.5 text-sm text-ivory tabular-nums">
          {quantity}
        </span>
      ) : null}
    </span>
  );
}
