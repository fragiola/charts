import { Component } from "@angular/core";
import { styles } from "./styles";

/** The app's arrow on the sorted column; the order itself is the header's `aria-sort`. */
@Component({
    selector: "app-sort-arrow",
    host: { class: "contents" },
    template: `<span aria-hidden="true" [class]="styles.sortAscending">↑</span><span aria-hidden="true" [class]="styles.sortDescending">↓</span>`,
})
export class SortArrow {
    protected readonly styles = styles;
}
