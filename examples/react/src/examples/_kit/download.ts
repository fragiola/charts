// Saving a file is the app's policy, never the library's: the exports return a string or a
// `Blob`, and this hands it to the browser as a download through a link, which is then let go.

/** Downloads `file` as `name`. */
export function download(
    file: Blob | string,
    name: string,
    type = "text/plain",
) {
    const blob = typeof file === "string" ? new Blob([file], { type }) : file;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url));
}

/** The background a chart's root is painted on, for an image that is not transparent. */
export function backgroundOf(element: Element): string | undefined {
    const root = element.closest('[data-charts-part="root"]');
    return root ? getComputedStyle(root).backgroundColor : undefined;
}
