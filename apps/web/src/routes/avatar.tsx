import { createFileRoute } from "@tanstack/react-router"
import { AvatarPage } from "@/features/avatar/avatar-page"
import { pageHead } from "@/features/seo/page-head"

export const Route = createFileRoute("/avatar")({
  component: AvatarPage,
  head: () =>
    pageHead({
      title: "Avatar · Matthieu d'Oultremont",
      description: "An interactive portrait in Three.js.",
      path: "/avatar",
      noindex: true,
    }),
})
