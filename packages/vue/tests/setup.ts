import { enableAutoUnmount } from "@vue/test-utils";
import { afterEach } from "vitest";

// every wrapper mounted by a test unmounts after it, as Testing Library's cleanup does
enableAutoUnmount(afterEach);
afterEach(() => {
    if (typeof document !== "undefined") document.body.innerHTML = "";
});
