import { defineStore } from "pinia";
import { getUsers } from "~/services/fakestore/users";
import type { User } from "#shared/types/fakestore";
import { isFresh, sharedRequest } from "~/utils/page-cache";

const request = sharedRequest<User[]>();

/**
 * 會員頁的使用者清單。API 操作台的使用者 CRUD 直接呼叫 services，不寫入這裡。
 * 載入失敗時錯誤會拋給呼叫端，由頁面的 useAsyncData 呈現。
 */
export const useUsersStore = defineStore("users", {
  state: () => ({
    users: [] as User[],
    loadedAt: 0,
  }),
  getters: {
    loaded: (state) => state.loadedAt > 0,
  },
  actions: {
    /** 已有資料時沿用 store 內容。 */
    async loadUsers() {
      if (isFresh(this.loadedAt)) return;
      // $reset replaces the array, invalidating any previous session's request.
      const session = this.users;
      const users = await request(session, () => getUsers());
      if (session !== this.users) return;
      // 略過缺欄位的會員，一筆壞資料才不會讓整頁失敗。
      this.users = users.filter(
        (user) => user?.username && user.email && user.name && user.address?.geolocation,
      );
      this.loadedAt = Date.now();
    },
  },
});
