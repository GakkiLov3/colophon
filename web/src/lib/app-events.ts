/** 工作台应用内通知：文章在本地成功写入待发布区（尚未发布到 GitHub）。 */
export const POST_SAVED_EVENT = "colophon:post-saved";

export interface PostSavedDetail {
  slug: string;
}
