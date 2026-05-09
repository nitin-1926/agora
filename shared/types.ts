/** The only user fields any other visitor may see. */
export type PublicUser = {
  id: string;
  handle: string | null;
  firstName: string | null;
  lastName: string | null;
  bio: string | null;
  profileImageUrl: string | null;
  bannerUrl: string | null;
  createdAt: Date | string | null;
};

export type SelfUser = PublicUser & { email: string | null };

export type Author = Pick<
  PublicUser,
  "id" | "handle" | "firstName" | "lastName" | "profileImageUrl"
>;