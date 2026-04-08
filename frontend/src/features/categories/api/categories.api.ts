import { apiClient } from "@/lib/api/client";
import type { Category, CreateCategoryDto } from "../types/category.types";

export async function getCategories(): Promise<Category[]> {
  const res = await apiClient.get<{ data: Category[] }>("/categories");
  return res.data.data;
}

export async function createCategory(dto: CreateCategoryDto): Promise<Category> {
  const res = await apiClient.post<{ data: Category }>("/categories", dto);
  return res.data.data;
}

export async function updateCategory(id: string, dto: Partial<CreateCategoryDto>): Promise<Category> {
  const res = await apiClient.put<{ data: Category }>(`/categories/${id}`, dto);
  return res.data.data;
}

export async function deleteCategory(id: string): Promise<void> {
  await apiClient.delete(`/categories/${id}`);
}
