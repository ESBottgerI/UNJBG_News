import { permanentRedirect } from "next/navigation";

// Fase 10: Category fue retirada. Se conserva la URL antigua como alias
// permanente para no romper accesos directos al panel.
export default function LegacyCategoriesPage(): never {
  permanentRedirect("/admin/topics");
}
