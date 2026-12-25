export interface ProductRating {
  rate: number;
  count: number;
}

export interface Product {
  id: number;
  title: string;
  price: number;
  description: string;
  category: string;
  image: string;
  rating: ProductRating;
}

export type CreateProductPayload = Omit<Product, "id" | "rating">;

export type UpdateProductPayload = Partial<CreateProductPayload>;

export interface CartProductItem {
  productId: number;
  quantity: number;
}

export interface Cart {
  id: number;
  userId: number;
  date: string;
  products: CartProductItem[];
}

export type CreateCartPayload = Omit<Cart, "id">;

export type UpdateCartPayload = Partial<CreateCartPayload>;

export interface UserName {
  firstname: string;
  lastname: string;
}

export interface UserAddress {
  city: string;
  street: string;
  number: number;
  zipcode: string;
  geolocation: {
    lat: string;
    long: string;
  };
}

export interface User {
  id: number;
  email: string;
  username: string;
  name: UserName;
  address: UserAddress;
  phone: string;
}

export type CreateUserPayload = Omit<User, "id"> & { password: string };

export type UpdateUserPayload = Partial<CreateUserPayload>;
