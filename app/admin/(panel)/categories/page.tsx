import { listCategories } from "@/server/services/categories";
import { CategoriesScreen } from "@/ui/admin/categories/categories-screen";
import { CategoriesSkeleton } from "@/ui/admin/page-skeletons";

import { AdminPage } from "../_components/admin-page";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Categories" };

interface CategoriesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** A09 Categories (FR-027). `?type=dish` opens the dish categories. */
export default function CategoriesPage({ searchParams }: CategoriesPageProps) {
  return (
    <AdminPage title="Categories" loading={<CategoriesSkeleton />}>
      <Categories searchParams={searchParams} />
    </AdminPage>
  );
}

async function Categories({ searchParams }: CategoriesPageProps) {
  const [products, dishes, { type }] = await Promise.all([
    listCategories("PRODUCT"),
    listCategories("DISH"),
    searchParams,
  ]);
  return (
    <CategoriesScreen
      products={products}
      dishes={dishes}
      initialType={type === "dish" ? "DISH" : "PRODUCT"}
    />
  );
}
