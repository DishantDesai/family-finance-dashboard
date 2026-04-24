import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  addSubcategory,
  updateSubcategory,
  deleteSubcategory,
} from "../api/categories.api";
import type { CreateCategoryDto, CreateSubcategoryDto } from "../types/category.types";

export function useCategories() {
  return useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: getCategories,
  });
}

export function useCategoryMutation() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["categories"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateCategoryDto) => createCategory(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateCategoryDto> }) =>
      updateCategory(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: invalidate,
  });

  const addSubMutation = useMutation({
    mutationFn: ({ categoryId, dto }: { categoryId: string; dto: CreateSubcategoryDto }) =>
      addSubcategory(categoryId, dto),
    onSuccess: invalidate,
  });

  const updateSubMutation = useMutation({
    mutationFn: ({ categoryId, subId, dto }: { categoryId: string; subId: string; dto: Partial<CreateSubcategoryDto> }) =>
      updateSubcategory(categoryId, subId, dto),
    onSuccess: invalidate,
  });

  const deleteSubMutation = useMutation({
    mutationFn: ({ categoryId, subId }: { categoryId: string; subId: string }) =>
      deleteSubcategory(categoryId, subId),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation, addSubMutation, updateSubMutation, deleteSubMutation };
}
