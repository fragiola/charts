<!--
    Writes what every value rune reads into `read`, in an effect that runs again whenever one of
    them changes. The axis' id is a getter of the prop, so another id is followed.
-->
<script lang="ts">
    import {
        type AxisEdge,
        useChart,
        useChartAxis,
        useChartBrush,
        useChartEmpty,
        useChartFormat,
        useChartGesture,
        useChartHover,
        useChartHoverPoints,
        useChartLayout,
        useChartSummary,
        useChartView,
    } from "../../src/index.js";

    let {
        read,
        axisId,
        edge,
    }: {
        read: Record<string, unknown>;
        axisId: string;
        edge?: AxisEdge | undefined;
    } = $props();

    const chart = useChart();
    const axis = useChartAxis(
        () => axisId,
        () => edge,
    );
    const hover = useChartHover();
    const points = useChartHoverPoints();
    const view = useChartView();
    const layout = useChartLayout();
    const summary = useChartSummary();
    const brush = useChartBrush();
    const empty = useChartEmpty();
    const gesture = useChartGesture();
    const format = useChartFormat();

    $effect(() => {
        read.model = chart.model;
        read.engine = chart.engine;
        read.axis = axis.state;
        read.axisProps = axis.props;
        read.hover = hover.current;
        read.points = points.current;
        read.view = view.current;
        read.layout = layout.current;
        read.summary = summary.current;
        read.brush = brush.current;
        read.empty = empty.current;
        read.gesture = gesture.current;
        read.format = format.current;
    });
</script>
