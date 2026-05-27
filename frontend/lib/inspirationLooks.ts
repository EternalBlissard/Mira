export interface InspirationLook {
  id: string;
  imageUrl: string;
  label: string;
  prompt: string;
}

export const INSPIRATION_LOOKS: InspirationLook[] = [
  {
    id: "makeup-glam",
    imageUrl: "/examples/after/example-2.jpg",
    label: "Soft glam",
    prompt: "Show me a soft glam makeup look like this",
  },
  {
    id: "hairstyle-curtain",
    imageUrl: "/examples/after/example-3.jpg",
    label: "Curtain bangs",
    prompt: "Try curtain bangs hairstyle on me",
  },
  {
    id: "outfit-styled",
    imageUrl: "/examples/after/example-1.jpg",
    label: "Styled outfit",
    prompt: "Help me style an outfit like this",
  },
  {
    id: "wedding",
    imageUrl: "/examples/after/example-2.jpg",
    label: "Bridal glow",
    prompt: "Give me a wedding look with soft bridal glam",
  },
];
