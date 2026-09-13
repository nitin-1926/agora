import { shareImage, shareImageSize } from "@/lib/share-image";

export const alt = "Agora: AI prompts you can read, run and fork";
export const size = shareImageSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({
    title: "AI prompts you can read, run and fork",
    footer: "An open library with credit to every author",
    inscription:
      "You are a careful editor. Read the {{draft}} twice before you change a word. Keep the author's voice, cut what repeats, and say why for every edit you make to the text.",
  });
}
