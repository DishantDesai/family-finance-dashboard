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
import type {
  Category,
  CreateCategoryDto,
  CreateSubcategoryDto,
  Subcategory,
} from "../types/category.types";

export function useCategories() {
  return useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: getCategories,
  });
}

export function useCategoryMutation() {
  const queryClient = useQueryClient();
  const categoriesKey = QUERY_KEYS.categories();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: categoriesKey });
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

  // ─── Subcategory mutations with optimistic updates ─────────────────────────

  const addSubMutation = useMutation({
    mutationFn: ({
      categoryId,
      dto,
    }: {
      categoryId: string;
      dto: CreateSubcategoryDto;
    }) => addSubcategory(categoryId, dto),
    onMutate: async ({ categoryId, dto }) => {
      await queryClient.cancelQueries({ queryKey: categoriesKey });
      const previous = queryClient.getQueryData<Category[]>(categoriesKey);
      const tempId = `tmp-${Date.now().toString()}`;
      queryClient.setQueryData<Category[]>(categoriesKey, (prev) =>
        prev?.map((c) =>
          c._id === categoryId
            ? {
                ...c,
                subcategories: [
                  ...(c.subcategories ?? []),
                  { _id: tempId, name: dto.name, emoji: dto.emoji } satisfies Subcategory,
                ],
              }
            : c,
        ),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(categoriesKey, ctx.previous);
    },
    onSettled: invalidate,
  });

  const updateSubMutation = useMutation({
    mutationFn: ({
      categoryId,
      subId,
      dto,
    }: {
      categoryId: string;
      subId: string;
      dto: Partial<CreateSubcategoryDto>;
    }) => updateSubcategory(categoryId, subId, dto),
    onMutate: async ({ categoryId, subId, dto }) => {
      await queryClient.cancelQueries({ queryKey: categoriesKey });
      const previous = queryClient.getQueryData<Category[]>(categoriesKey);
      queryClient.setQueryData<Category[]>(categoriesKey, (prev) =>
        prev?.map((c) =>
          c._id === categoryId
            ? {
                ...c,
                subcategories: (c.subcategories ?? []).map((s) =>
                  s._id === subId ? { ...s, ...dto } : s,
                ),
              }
            : c,
        ),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(categoriesKey, ctx.previous);
    },
    onSettled: invalidate,
  });

  const deleteSubMutation = useMutation({
    mutationFn: ({ categoryId, subId }: { categoryId: string; subId: string }) =>
      deleteSubcategory(categoryId, subId),
    onMutate: async ({ categoryId, subId }) => {
      await queryClient.cancelQueries({ queryKey: categoriesKey });
      const previous = queryClient.getQueryData<Category[]>(categoriesKey);
      queryClient.setQueryData<Category[]>(categoriesKey, (prev) =>
        prev?.map((c) =>
          c._id === categoryId
            ? {
                ...c,
                subcategories: (c.subcategories ?? []).filter(
                  (s) => s._id !== subId,
                ),
              }
            : c,
        ),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(categoriesKey, ctx.previous);
    },
    onSettled: invalidate,
  });

  return {
    createMutation,
    updateMutation,
    deleteMutation,
    addSubMutation,
    updateSubMutation,
    deleteSubMutation,
  };
}
