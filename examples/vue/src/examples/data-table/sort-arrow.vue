<script setup lang="ts">
import { styles } from "./styles";

// The app's arrow on the sorted column; the order itself is the header's `aria-sort`.
</script>

<template>
    <span aria-hidden="true" :class="styles.sortAscending">↑</span>
    <span aria-hidden="true" :class="styles.sortDescending">↓</span>
</template>
