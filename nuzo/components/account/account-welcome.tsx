import Image from "next/image";
import type { ReactNode } from "react";
import experience from "@/assets/images/experience.webp";
import { ACCOUNT_PANEL } from "./account-ui";

interface AccountWelcomeProps {
  firstName?: string | null;
  /** Sentence under the greeting. */
  message: string;
  /** Buttons under the sentence. */
  actions?: ReactNode;
}

/** Banner of the account home: the greeting, beside the brand's mood photo from tablets up. */
export function AccountWelcome({ firstName, message, actions }: AccountWelcomeProps) {
  return (
    <section className={`relative overflow-hidden ${ACCOUNT_PANEL}`}>
      <div className="absolute inset-y-0 right-0 hidden w-1/2 sm:block">
        <Image
          src={experience}
          alt=""
          fill
          loading="eager"
          // Wider than its frame: the panoramic photo is cropped at the sides.
          sizes="(min-width: 640px) 900px, 1px"
          className="object-cover object-[50%_75%] [mask-image:linear-gradient(to_right,transparent,#000_55%)]"
        />
      </div>
      <div className="relative px-5 py-7 sm:max-w-[62%] sm:px-7 lg:py-9">
        <h1 className="font-display text-4xl leading-none wrap-anywhere italic lg:text-5xl">
          Bonjour{firstName ? ` ${firstName}` : ""}
        </h1>
        <p className="mt-3 text-lg text-ink-soft">{message}</p>
        {actions ? <div className="mt-5 flex flex-wrap gap-3">{actions}</div> : null}
      </div>
    </section>
  );
}
