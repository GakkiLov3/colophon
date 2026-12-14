import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  extractGithubAlert,
  highlightCode,
  isAllowedIframeHost,
  isAllowedIframeUrl,
  isSafeHttpUrl,
  parseAdmonitionDirective,
  parseDirectiveAttributes,
  parseGithubRepo,
  parseLeafDirective,
  renderAdmonitionHtml,
  renderGithubCardHtml,
  renderLeafDirectiveHtml,
  renderVideoHtml,
  resolveVideo,
  splitSpoilers,
  transformSpoilers,
} from "../src/index";

describe("resolveVideo", () => {
  it("resolves YouTube links to youtube-nocookie embeds", () => {
    const embed = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
    for (const src of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtube.com/watch?v=dQw4w9WgXcQ&t=10",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      "https://www.youtube.com/live/dQw4w9WgXcQ",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    ]) {
      expect(resolveVideo(src)).toEqual({ provider: "youtube", embedUrl: embed });
    }
  });

  it("resolves Bilibili links to the player", () => {
    expect(resolveVideo("https://www.bilibili.com/video/BV1xx411c7mD/?p=1")).toEqual({
      provider: "bilibili",
      embedUrl: "https://player.bilibili.com/player.html?bvid=BV1xx411c7mD&page=1",
    });
    expect(resolveVideo("https://m.bilibili.com/video/av170001")).toEqual({
      provider: "bilibili",
      embedUrl: "https://player.bilibili.com/player.html?aid=170001&page=1",
    });
    expect(resolveVideo("https://player.bilibili.com/player.html?bvid=BV1xx411c7mD")).toEqual({
      provider: "bilibili",
      embedUrl: "https://player.bilibili.com/player.html?bvid=BV1xx411c7mD&page=1",
    });
    expect(resolveVideo("https://player.bilibili.com/player.html?aid=170001")).toEqual({
      provider: "bilibili",
      embedUrl: "https://player.bilibili.com/player.html?aid=170001&page=1",
    });
  });

  it("rejects unsafe, unknown and malformed URLs", () => {
    for (const src of [
      "",
      "   ",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "ftp://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "//www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://example.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=abc",
      "https://www.youtube.com/channel/abc",
      "https://www.bilibili.com/",
      "https://www.bilibili.com/video/xx123",
      "https://player.bilibili.com/player.html?foo=bar",
    ]) {
      expect(resolveVideo(src), src).toBeNull();
    }
  });
});

describe("iframe whitelist", () => {
  it("recognizes safe http(s) URLs", () => {
    expect(isSafeHttpUrl("https://example.com/x")).toBe(true);
    expect(isSafeHttpUrl("http://example.com")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,hi")).toBe(false);
    expect(isSafeHttpUrl("//example.com")).toBe(false);
    expect(isSafeHttpUrl("not a url")).toBe(false);
  });

  it("allows only whitelisted iframe hosts", () => {
    for (const host of [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtube-nocookie.com",
      "www.youtube-nocookie.com",
      "bilibili.com",
      "www.bilibili.com",
      "m.bilibili.com",
      "player.bilibili.com",
    ]) {
      expect(isAllowedIframeHost(host), host).toBe(true);
    }
    for (const host of ["youtu.be", "evil-youtube.com", "youtube.com.evil.com", "evil.com", "player.bilibili.com.evil.com"]) {
      expect(isAllowedIframeHost(host), host).toBe(false);
    }
  });

  it("checks iframe src URLs", () => {
    expect(isAllowedIframeUrl("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe(true);
    expect(isAllowedIframeUrl("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")).toBe(true);
    expect(isAllowedIframeUrl("https://player.bilibili.com/player.html?bvid=BV1xx411c7mD")).toBe(true);
    for (const src of [
      "https://evil.com/embed/x",
      "javascript:alert(1)",
      "data:text/html,hi",
      "//www.youtube.com/embed/x",
      "https://www.youtube.com.evil.com/embed/x",
      "",
    ]) {
      expect(isAllowedIframeUrl(src), src).toBe(false);
    }
  });
});

describe("directives and admonitions", () => {
  it("parses directive attributes with quotes and curly quotes", () => {
    expect(parseDirectiveAttributes('repo="owner/repo"')).toEqual({ repo: "owner/repo" });
    expect(parseDirectiveAttributes("src='https://youtu.be/abcdef' page=2")).toEqual({
      src: "https://youtu.be/abcdef",
      page: "2",
    });
    expect(parseDirectiveAttributes("repo=“owner/repo”")).toEqual({ repo: "owner/repo" });
    expect(parseDirectiveAttributes("")).toEqual({});
  });

  it("parses leaf directives", () => {
    expect(parseLeafDirective('::github{repo="owner/repo"}')).toEqual({
      name: "github",
      attrs: { repo: "owner/repo" },
    });
    expect(parseLeafDirective('  ::video{src="https://youtu.be/abcdef"}  ')).toEqual({
      name: "video",
      attrs: { src: "https://youtu.be/abcdef" },
    });
    expect(parseLeafDirective("not a directive")).toBeNull();
    expect(parseLeafDirective("::{}")).toBeNull();
  });

  it("parses admonition containers with titles and nested blocks", () => {
    expect(parseAdmonitionDirective(":::note\nhello **world**\n:::\nrest")).toEqual({
      type: "note",
      title: "",
      body: "hello **world**",
      raw: ":::note\nhello **world**\n:::\n",
    });
    expect(parseAdmonitionDirective(":::tip[Did you know?]\nbody\n:::" )).toEqual({
      type: "tip",
      title: "Did you know?",
      body: "body",
      raw: ":::tip[Did you know?]\nbody\n:::",
    });
    expect(parseAdmonitionDirective(":::WARNING 注意安全\nline\n:::")).toEqual({
      type: "warning",
      title: "注意安全",
      body: "line",
      raw: ":::WARNING 注意安全\nline\n:::",
    });
    const nested = parseAdmonitionDirective(":::note\nouter\n:::tip\ninner\n:::\n:::");
    expect(nested?.body).toBe("outer\n:::tip\ninner\n:::");
    expect(parseAdmonitionDirective(":::notebook\nno\n:::")).toBeNull();
    expect(parseAdmonitionDirective(":::note\nunclosed")).toBeNull();
  });

  it("ignores ::: markers inside fenced code blocks", () => {
    const backticks = ":::note\n```\n:::tip\n:::\n```\nafter\n:::";
    expect(parseAdmonitionDirective(backticks)).toEqual({
      type: "note",
      title: "",
      body: "```\n:::tip\n:::\n```\nafter",
      raw: backticks,
    });
    const tildes = ":::tip\n~~~js\n:::\n~~~\nend\n:::";
    expect(parseAdmonitionDirective(tildes)).toEqual({
      type: "tip",
      title: "",
      body: "~~~js\n:::\n~~~\nend",
      raw: tildes,
    });
    // 不同围栏字符不互相闭合，也不把未知内容当 ::: 指令
    expect(parseAdmonitionDirective(":::warning\n````\n```\n:::\n````\nend\n:::")?.body).toBe(
      "````\n```\n:::\n````\nend",
    );
  });

  it("extracts GitHub alerts", () => {
    expect(extractGithubAlert("[!NOTE]\nhello")).toEqual({
      type: "note",
      rest: "hello",
      markerLength: 8,
    });
    expect(extractGithubAlert("[!tip] inline")).toEqual({
      type: "tip",
      rest: "inline",
      markerLength: 7,
    });
    expect(extractGithubAlert("  [!CAUTION]\ncareful")).toEqual({
      type: "caution",
      rest: "careful",
      markerLength: 13,
    });
    expect(extractGithubAlert("[!NOTEBOOK] nope")).toBeNull();
    expect(extractGithubAlert("normal paragraph")).toBeNull();
  });

  it("renders admonitions and rejects unknown types safely", () => {
    const html = renderAdmonitionHtml("warning", "Careful <now>", "<p>body</p>");
    expect(html).toContain('class="colophon-admonition"');
    expect(html).toContain('data-admonition-type="warning"');
    expect(html).toContain("Careful &lt;now&gt;");
    expect(html).toContain("<p>body</p>");
    expect(renderAdmonitionHtml("warning", "", "")).toContain(">WARNING<");
    expect(renderAdmonitionHtml("bogus", "x", "")).toContain('data-admonition-type="note"');
  });
});

describe("video and GitHub cards", () => {
  it("renders whitelisted video iframes with lazy loading", () => {
    const yt = renderVideoHtml("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(yt).toContain('class="colophon-video"');
    expect(yt).toContain("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(yt).toContain('loading="lazy"');
    expect(yt).toContain("allowfullscreen");

    const bili = renderVideoHtml("https://www.bilibili.com/video/BV1xx411c7mD");
    expect(bili).toContain('data-video-provider="bilibili"');
    expect(bili).toContain("https://player.bilibili.com/player.html?bvid=BV1xx411c7mD&amp;page=1");
  });

  it("degrades unknown or unsafe URLs to fallback cards", () => {
    const unknown = renderVideoHtml("https://example.com/video?a=1&b=2");
    expect(unknown).toContain('class="colophon-video-fallback"');
    expect(unknown).toContain('href="https://example.com/video?a=1&amp;b=2"');
    expect(unknown).not.toContain("<iframe");

    const unsafe = renderVideoHtml("javascript:alert(1)");
    expect(unsafe).toContain('class="colophon-video-fallback"');
    expect(unsafe).not.toContain("<iframe");
    expect(unsafe).not.toContain("href=");
    expect(unsafe).toContain(">javascript:alert(1)<");
  });

  it("renders GitHub repo cards and parses repo inputs", () => {
    expect(parseGithubRepo("https://github.com/GakkiLov3/colophon/")).toBe("GakkiLov3/colophon");
    expect(parseGithubRepo("owner/repo")).toBe("owner/repo");
    expect(parseGithubRepo("owner")).toBeNull();
    expect(parseGithubRepo("owner/repo/extra")).toBeNull();

    const card = renderGithubCardHtml("GakkiLov3/colophon");
    expect(card).toContain('class="colophon-github-card"');
    expect(card).toContain('href="https://github.com/GakkiLov3/colophon"');
    expect(card).toContain("GakkiLov3/colophon");
    expect(card).not.toContain("<script");

    const invalid = renderGithubCardHtml("<bad>");
    expect(invalid).toContain("colophon-github-card-invalid");
    expect(invalid).toContain("&lt;bad&gt;");
  });

  it("dispatches leaf directives", () => {
    expect(renderLeafDirectiveHtml("video", { src: "https://youtu.be/dQw4w9WgXcQ" })).toContain("colophon-video");
    expect(renderLeafDirectiveHtml("github", { repo: "a/b" })).toContain("colophon-github-card");
    expect(renderLeafDirectiveHtml("other", {})).toContain("::other{...}");
  });
});

describe("spoilers", () => {
  it("splits and escapes spoiler text", () => {
    expect(splitSpoilers("a :spoiler[secret] b :spoiler[two] c")).toEqual([
      { kind: "text", value: "a " },
      { kind: "spoiler", value: "secret" },
      { kind: "text", value: " b " },
      { kind: "spoiler", value: "two" },
      { kind: "text", value: " c" },
    ]);
    expect(splitSpoilers("plain")).toEqual([{ kind: "text", value: "plain" }]);
    const html = transformSpoilers("<x> :spoiler[<b>hidden</b>]");
    expect(html).toBe('&lt;x&gt; <span class="colophon-spoiler" tabindex="0">&lt;b&gt;hidden&lt;/b&gt;</span>');
  });
});

describe("highlightCode", () => {
  it("escapes HTML before wrapping tokens", () => {
    const html = highlightCode('const x = "<script>alert(1)</script>";', "js");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('class="tok-keyword">const<');
    expect(html).toContain('class="tok-string"');
    expect(escapeHtml('<a href="x">&\'')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  });

  it("highlights JS/TS comments, numbers and functions", () => {
    const html = highlightCode("// note\nfunction greet(n) { return n + 42; }", "typescript");
    expect(html).toContain('tok-comment');
    expect(html).toContain('tok-keyword">function');
    expect(html).toContain('tok-function">greet');
    expect(html).toContain('tok-number">42');
  });

  it("highlights JSON keys, strings and literals", () => {
    const html = highlightCode('{"name": "colophon", "ok": true, "n": 3}', "json");
    expect(html).toContain('tok-property">&quot;name&quot;');
    expect(html).toContain('tok-string">&quot;colophon&quot;');
    expect(html).toContain('tok-literal">true');
    expect(html).toContain('tok-number">3');
  });

  it("highlights HTML tags, attributes and comments", () => {
    const html = highlightCode('<!-- hi -->\n<div class="box">text</div>', "html");
    expect(html).not.toContain("<!-- hi -->");
    expect(html).toContain('tok-comment');
    expect(html).toContain('tok-tag">div');
    expect(html).toContain('tok-attr">class');
    expect(html).toContain('tok-string">&quot;box&quot;');
    expect(html).toContain("&lt;!-- hi --&gt;");
  });

  it("highlights CSS, bash and python common tokens", () => {
    const css = highlightCode("/* c */\n.card { color: #fff; margin: 12px; }", "css");
    expect(css).toContain("tok-comment");
    expect(css).toContain("tok-property");
    expect(css).toContain("tok-number");

    const bash = highlightCode('if [ -f x ]; then echo "$HOME" $USER; fi # done', "bash");
    expect(bash).toContain("tok-keyword");
    expect(bash).toContain("tok-variable");
    expect(bash).toContain("tok-string");
    expect(bash).toContain("tok-comment");
    expect(bash).toContain("tok-attr");

    const py = highlightCode('def greet(name):\n    # hi\n    return "hello" + str(1)', "python");
    expect(py).toContain('tok-keyword">def');
    expect(py).toContain("tok-function");
    expect(py).toContain("tok-string");
    expect(py).toContain("tok-builtin");
    expect(py).toContain("tok-comment");
  });

  it("plain or unknown languages only escape", () => {
    expect(highlightCode("<b>hi</b>", "unknownlang")).toBe("&lt;b&gt;hi&lt;/b&gt;");
    expect(highlightCode("", "js")).toBe("");
    expect(highlightCode("const x = 1", "")).toBe("const x = 1");
  });
});
