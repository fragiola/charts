<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { ref } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import SortArrow from "./sort-arrow.vue";
import { styles } from "./styles";

// The same data as a table, for whoever reads a table better than a line. `Chart.DataTable` joins
// the series on their day (a row per day, a column per city), sorts by any column, renders only
// the rows in view and says the real size with `aria-rowcount`. The toggle, the caption, the
// column names and every cell's text are the app's.

defineProps<{
    seriesIds: readonly string[];
    seriesName: (seriesId: string) => string;
}>();

const open = ref(false);
</script>

<template>
    <div :class="styles.tableBar">
        <Clickable.Button
            variant="outline"
            size="sm"
            :aria-expanded="open"
            @click="open = !open"
        >
            {{ open ? "Hide data table" : "Show data table" }}
        </Clickable.Button>
    </div>
    <Chart.DataTable
        v-if="open"
        :series-ids="seriesIds"
        :row-height="28"
        caption="Daily mean temperature in Lisbon and Porto, every day of 2025"
        data-testid="data-table"
        :class="styles.table"
    >
        <template #header>
            <Chart.DataTableHeader>
                <Chart.DataTableSort :class="styles.sort">
                    Day
                    <SortArrow />
                </Chart.DataTableSort>
            </Chart.DataTableHeader>
            <Chart.DataTableHeader
                v-for="id in seriesIds"
                :key="id"
                :series-id="id"
                :class="styles.numericHeader"
            >
                <Chart.DataTableSort :class="styles.sort">
                    {{ seriesName(id) }}
                    <SortArrow />
                </Chart.DataTableSort>
            </Chart.DataTableHeader>
        </template>
        <!-- a row is one day: its header, then each city's value on that day -->
        <template #default="{ row }">
            <th scope="row" :class="styles.rowHeader">{{ format.day(row.key) }}</th>
            <td v-for="cell in row.cells" :key="cell.seriesId" :class="styles.numericCell">
                {{ cell.index === undefined ? "" : `${format.number(cell.value)} °C` }}
            </td>
        </template>
    </Chart.DataTable>
</template>
