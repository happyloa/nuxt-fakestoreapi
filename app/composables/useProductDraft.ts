/**
 * 填到一半的商品。留在記憶體裡，離開頁面或在其他分頁登出後，
 * 同一位會員回來時還在；換人登入就重新開始。
 */
export const useProductDraft = () => {
  const auth = useAuthStore();
  const empty = () => ({
    userId: auth.user?.id,
    title: "",
    price: "",
    description: "",
    image: "",
    category: "",
  });
  const draft = useState("product-draft", empty);
  const reset = () => {
    draft.value = empty();
  };
  if (draft.value.userId !== auth.user?.id) reset();
  return { draft, reset };
};
