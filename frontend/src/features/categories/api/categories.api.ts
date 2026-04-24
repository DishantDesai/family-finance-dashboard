import { apiClient } from "@/lib/api/client";
import type { Category, CreateCategoryDto, CreateSubcategoryDto } from "../types/category.types";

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

export async function addSubcategory(categoryId: string, dto: CreateSubcategoryDto): Promise<Category> {
  const res = await apiClient.post<{ data: Category }>(`/categories/${categoryId}/subcategories`, dto);
  return res.data.data;
}

export async function updateSubcategory(
  categoryId: string,
  subId: string,
  dto: Partial<CreateSubcategoryDto>
): Promise<Category> {
  const res = await apiClient.put<{ data: Category }>(`/categories/${categoryId}/subcategories/${subId}`, dto);
  return res.data.data;
}

export async function deleteSubcategory(categoryId: string, subId: string): Promise<Category> {
  const res = await apiClient.delete<{ data: Category }>(`/categories/${categoryId}/subcategories/${subId}`);
  return res.data.data;
}
