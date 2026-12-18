import { describe, expect, it } from "vitest";
import {
  commitAgentChanges,
  deleteAgentChange,
  prepareImageUpload,
  uploadTitleSlug,
  validateImagePayload,
} from "../src/index";
import { makeGitHub, manifest, site } from "./helpers";

function imageBase64(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes));
}

const PNG = imageBase64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const JPG = imageBase64([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const GIF = btoa("GIF89a\u0001\u0000\u0001\u0000\u0000\u0000\u0000");
const WEBP = imageBase64([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20]);
const AVIF = imageBase64([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x69, 0x66, 0x31, 0x00, 0x00, 0x00, 0x00,
  0x61, 0x76, 0x69, 0x66, 0x6d, 0x69, 0x66, 0x31,
]);

const notesManifest = {
  ...manifest,
  content: { ...manifest.content, notes: "src/content/notes" },
  capabilities: { catalog: 1, provides: ["notes"] },
};
const mediaSite = { ...site, owner: "student", repo: "student.github.io", manifest: notesManifest, url: "https://student.github.io/" };

describe("image payload validation and preparation", () => {
  it("accepts png, jpg, gif, webp and avif with verified magic bytes", () => {
    for (const [name, base64] of [
      ["a.png", PNG],
      ["a.jpg", JPG],
      ["a.gif", GIF],
      ["a.webp", WEBP],
      ["a.avif", AVIF],
    ] as const) {
      const validated = validateImagePayload(name, ` \n${base64}\n`);
      expect(validated.base64).toBe(base64);
      expect(validated.size).toBe(Buffer.from(base64, "base64").length);
    }
  });

  it("rejects unsupported types, fake magic, invalid base64 and oversized payloads", () => {
    const cases: [string, string][] = [
      ["a.svg", PNG],
      ["a.png", JPG],
      ["a.jpg", PNG],
      ["a.png", "!!!!"],
      ["a.png", ""],
      ["a.png", "A".repeat(7_000_000)],
    ];
    for (const [name, base64] of cases) {
      expect(() => validateImagePayload(name, base64)).toThrowError(expect.objectContaining({ code: "invalid_input" }));
    }
    expect(() => validateImagePayload(42 as never, PNG)).toThrowError(expect.objectContaining({ code: "invalid_input" }));
  });

  it("prepares safe deduplicated upload paths and readable names", () => {
    const prepared = prepareImageUpload({
      name: "../My Photo.PNG",
      base64: PNG,
      title: "  我的作品  ",
      date: "2026-12-18",
      existing: ["我的作品-2026-12-18.png", "我的作品-2026-12-18-2.png"],
    });
    expect(prepared).toMatchObject({
      path: "public/uploads/我的作品-2026-12-18-3.png",
      sitePath: "/uploads/我的作品-2026-12-18-3.png",
      fileName: "我的作品-2026-12-18-3.png",
      base64: PNG,
    });
    expect(prepared.path).not.toContain("..");
    expect(uploadTitleSlug("v1..0")).toBe("v1-0");
    const dotted = prepareImageUpload({ name: "photo.png", base64: PNG, title: "v1..0", date: "2026-12-18" });
    expect(dotted.path).toBe("public/uploads/v1-0-2026-12-18.png");
    expect(dotted.path).not.toContain("..");
  });

  it("requires a real file extension so validation matches the generated filename", () => {
    expect(() => validateImagePayload("jpg", JPG)).toThrowError(expect.objectContaining({ code: "invalid_input" }));
    expect(() => validateImagePayload(".png", PNG)).toThrowError(expect.objectContaining({ code: "invalid_input" }));
    expect(() => validateImagePayload("photo.", PNG)).toThrowError(expect.objectContaining({ code: "invalid_input" }));
    const prepared = prepareImageUpload({ name: "photo.jpg", base64: JPG, title: "photo", date: "2026-12-18" });
    expect(prepared.path).toBe("public/uploads/photo-2026-12-18.jpg");
    for (const date of ["2026-02-30", "", " 2026-12-18 ", "2026-2-3"]) {
      expect(() => prepareImageUpload({ name: "photo.png", base64: PNG, date })).toThrowError(
        expect.objectContaining({ code: "invalid_input" }),
      );
    }
  });
});

describe("guarded deletions in commitAgentChanges", () => {
  function captureServer() {
    let blobs = 0;
    return (call: { method: string; path: string; body: unknown }) => {
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") {
        return { body: { object: { sha: "p" } } };
      }
      if (call.path === "/repos/student/student.github.io/git/commits/p") {
        return { body: { sha: "p", tree: { sha: "t0" } } };
      }
      if (call.path === "/repos/student/student.github.io/git/blobs") {
        blobs += 1;
        return { body: { sha: `blob${blobs}` } };
      }
      if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "t1" } };
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "c1" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      return { status: 404, body: { message: "not found" } };
    };
  }

  it("commits base64 images with validated paths and controlled delete entries", async () => {
    const { gh, calls } = makeGitHub(captureServer());
    const result = await commitAgentChanges(
      gh,
      mediaSite,
      [
        { path: "public/uploads/我的作品-2026-12-18.png", content: ` ${PNG} `, encoding: "base64" },
        deleteAgentChange(notesManifest, "post", "hello"),
        deleteAgentChange(notesManifest, "project", "demo"),
        deleteAgentChange(notesManifest, "note", "memo"),
      ],
      { expectedParentSha: "p" },
    );
    expect(result).toMatchObject({ commitSha: "c1", previousSha: "p", files: 4 });
    const tree = calls.find((call) => call.method === "POST" && call.path.endsWith("/git/trees"))?.body as {
      tree: { path: string; sha: string | null }[];
    };
    expect(tree.tree).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "public/uploads/我的作品-2026-12-18.png", sha: "blob1" }),
        expect.objectContaining({ path: "src/content/posts/hello.md", sha: null }),
        expect.objectContaining({ path: "src/content/projects/demo.md", sha: null }),
        expect.objectContaining({ path: "src/content/notes/memo.md", sha: null }),
      ]),
    );
    const blob = calls.find((call) => call.method === "POST" && call.path.endsWith("/git/blobs"))?.body as {
      content: string;
      encoding: string;
    };
    expect(blob.encoding).toBe("base64");
    expect(blob.content).toBe(PNG);
    expect(String(blob.content)).not.toContain(" ");
  });

  it("rejects unmarked deletions and unsafe image or delete paths before calling GitHub", async () => {
    const { gh, calls } = makeGitHub(captureServer());
    const invalid = [
      { path: "src/content/posts/hello.md", content: null },
      { path: "src/content/posts/hello.md", content: null, delete: true },
      { path: "src/content/posts/hello.md", content: null, delete: false },
      { path: "src/content/posts/hello.md", content: "text", delete: true },
      { path: "AGENTS.md", content: null, delete: true },
      { path: "src/data/profile.json", content: null, delete: true },
      { path: "src/data/site.json", content: null, delete: true },
      { path: "public/uploads/x.png", content: null, delete: true },
      { path: ".github/workflows/deploy.yml", content: null, delete: true },
      { path: "src/content/posts/sub/hello.md", content: null, delete: true },
      { path: "src/content/posts/x.md", content: PNG, encoding: "base64" },
      { path: "public/uploads/sub/x.png", content: PNG, encoding: "base64" },
      { path: "public/uploads/x.svg", content: PNG, encoding: "base64" },
      { path: "public/uploads/x.png", content: JPG, encoding: "base64" },
      { path: "public/uploads/x.png", content: PNG, encoding: "gzip" as never },
    ];
    for (const change of invalid) {
      await expect(commitAgentChanges(gh, mediaSite, [change as never])).rejects.toMatchObject({ code: "invalid_input" });
    }
    expect(() => deleteAgentChange(manifest, "note", "n")).toThrowError(
      expect.objectContaining({ code: "unsupported_capability" }),
    );
    expect(calls).toHaveLength(0);
  });
});
