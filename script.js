
/* ==========================================
   BILLBOARD HOT 100
   Interactive Artist Rankings
========================================== */

// CSV filename
const csvFile = "h100_history(1).csv";

// Chart dimensions
const chartWidth = 1000;
const barHeight = 43;

const margin = {
    top: 25,
    right: 100,
    bottom: 75,
    left: 180
};


// ==========================================
// DATE PARSING
// ==========================================

function parseChartDate(value) {

    if (!value) {
        return null;
    }

    const text = value.trim();

    let year;
    let month;
    let day;

    // Supports YYYY-MM-DD
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(text)) {

        const parts = text.split("-").map(Number);

        year = parts[0];
        month = parts[1];
        day = parts[2];

    }

    // Supports M/D/YYYY or MM/DD/YYYY
    else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(text)) {

        const parts = text.split("/").map(Number);

        month = parts[0];
        day = parts[1];
        year = parts[2];

    }

    else {

        const parsed = new Date(text);

        if (Number.isNaN(parsed.getTime())) {
            return null;
        }

        return new Date(
            parsed.getFullYear(),
            parsed.getMonth(),
            parsed.getDate()
        );
    }

    const date = new Date(year, month - 1, day);

    // Reject invalid dates
    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return null;
    }

    return date;
}


// ==========================================
// FORMAT DATES
// ==========================================

function formatDate(date) {

    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });

}


// ==========================================
// LOAD AND PROCESS DATA
// ==========================================

async function createVisualization() {

    const chartContainer = d3.select("#artist-chart");

    try {

        // Load CSV data
        const data = await d3.csv(csvFile);

        if (!data.length) {
            throw new Error("The CSV file contains no data.");
        }


        // Parse chart dates
        const rows = data.map(d => ({
            artist: d.artist ? d.artist.trim() : "",
            title: d.title ? d.title.trim() : "",
            chartDate: parseChartDate(d.chart_date)
        }));


        // Keep valid records
        const validRows = rows.filter(d =>
            d.artist &&
            d.chartDate &&
            d.title
        );


        if (!validRows.length) {
            throw new Error(
                "No valid chart records were found. Check the CSV columns and date format."
            );
        }


        const startDate = new Date(2006, 9, 31);
        const latestDate = new Date(2026, 9, 31);


        // Filter records to the selected 20-year period
        const filteredData = validRows.filter(d =>
            d.chartDate >= startDate &&
            d.chartDate <= latestDate
        );


        // ==========================================
        // COUNT WEEKLY ARTIST APPEARANCES
        // ==========================================

        // Each CSV row represents one weekly chart entry.
        // Artist credits are counted as they appear in the CSV.

        const artistCounts = d3.rollup(
            filteredData,
            rows => rows.length,
            d => d.artist
        );


        // Convert counts into an array
        const artistData = Array.from(
            artistCounts,
            ([artist, appearances]) => ({
                artist,
                appearances
            })
        );


        // Sort artists from highest to lowest
        artistData.sort(
            (a, b) => b.appearances - a.appearances
        );


        // Select the top 10 artists
        const topArtists = artistData.slice(0, 10);


        if (!topArtists.length) {
            throw new Error("No artists were found for this period.");
        }


        // ==========================================
        // UPDATE SUMMARY INFORMATION
        // ==========================================

        d3.select("#date-range")
            .text(
                `${formatDate(startDate)} – ${formatDate(latestDate)}`
            );

        d3.select("#record-count")
            .text(
                filteredData.length.toLocaleString("en-US")
            );

        d3.select("#artist-count")
            .text(
                artistData.length.toLocaleString("en-US")
            );


        // ==========================================
        // CREATE CHART
        // ==========================================

        chartContainer.selectAll("*").remove();

        const chartHeight = Math.max(
            420,
            topArtists.length * barHeight
        );

        const innerWidth =
            chartWidth - margin.left - margin.right;

        const innerHeight = chartHeight;


        // Create SVG
        const svg = chartContainer
            .append("svg")
            .attr(
                "viewBox",
                `0 0 ${chartWidth} ${
                    chartHeight + margin.top + margin.bottom
                }`
            )
            .attr("role", "img")
            .attr(
                "aria-label",
                "Horizontal bar chart showing the top ten artists by weekly Billboard Hot 100 appearances."
            );


        // Main chart group
        const chart = svg
            .append("g")
            .attr(
                "transform",
                `translate(${margin.left},${margin.top})`
            );


        // ==========================================
        // X SCALE
        // ==========================================

        const x = d3.scaleLinear()
            .domain([
                0,
                d3.max(topArtists, d => d.appearances) * 1.12
            ])
            .nice()
            .range([0, innerWidth]);


        // ==========================================
        // Y SCALE
        // ==========================================

        const y = d3.scaleBand()
            .domain(topArtists.map(d => d.artist))
            .range([0, innerHeight])
            .padding(0.28);


        // ==========================================
        // GRID LINES
        // ==========================================

        chart.append("g")
            .attr("class", "grid")
            .attr(
                "transform",
                `translate(0,${innerHeight})`
            )
            .call(
                d3.axisBottom(x)
                    .ticks(5)
                    .tickSize(-innerHeight)
                    .tickFormat("")
            );


        // ==========================================
        // TOOLTIP
        // ==========================================

        const tooltip = d3.select("#tooltip");


        // ==========================================
        // HORIZONTAL BARS
        // ==========================================

        chart.selectAll(".bar")
            .data(topArtists)
            .join("rect")
            .attr("class", "bar")
            .attr("x", 0)
            .attr("y", d => y(d.artist))
            .attr("width", d => x(d.appearances))
            .attr("height", y.bandwidth())
            .attr("rx", 6)

            // Show tooltip on hover
            .on("mouseenter", function(event, d) {

                d3.select(this)
                    .attr("fill", "#E9A5D0");

                tooltip
                    .style("opacity", 1)
                    .html(`
                        <strong>${d.artist}</strong><br>
                        ${d.appearances.toLocaleString("en-US")}
                        weekly chart appearances
                    `);

            })

            // Move tooltip with cursor
            .on("mousemove", function(event) {

                tooltip
                    .style("left", `${event.clientX + 15}px`)
                    .style("top", `${event.clientY - 15}px`);

            })

            // Hide tooltip
            .on("mouseleave", function() {

                d3.select(this)
                    .attr("fill", "#8054CF");

                tooltip.style("opacity", 0);

            });


        // ==========================================
        // ARTIST LABELS
        // ==========================================

        chart.append("g")
            .attr("class", "axis")
            .call(d3.axisLeft(y))
            .call(axis =>
                axis.select(".domain").remove()
            )
            .call(axis =>
                axis.selectAll("line").remove()
            );


        // ==========================================
        // X AXIS
        // ==========================================

        chart.append("g")
            .attr("class", "axis")
            .attr(
                "transform",
                `translate(0,${innerHeight})`
            )
            .call(
                d3.axisBottom(x)
                    .ticks(5)
                    .tickFormat(d3.format(","))
            );


        // ==========================================
        // VALUES AT THE END OF EACH BAR
        // ==========================================

        chart.selectAll(".value-label")
            .data(topArtists)
            .join("text")
            .attr("class", "value-label")
            .attr(
                "x",
                d => x(d.appearances) + 9
            )
            .attr(
                "y",
                d => y(d.artist) + y.bandwidth() / 2
            )
            .attr("dy", "0.35em")
            .text(
                d => d.appearances.toLocaleString("en-US")
            );


        // ==========================================
        // X AXIS TITLE
        // ==========================================

        svg.append("text")
            .attr("class", "axis-title")
            .attr("text-anchor", "middle")
            .attr(
                "x",
                margin.left + innerWidth / 2
            )
            .attr(
                "y",
                margin.top + innerHeight + 55
            )
            .text("Number of weekly chart appearances");


        console.log("Billboard visualization loaded successfully.");

        console.log("Date range:", startDate, latestDate);

        console.log("Top 10 artists:", topArtists);


    } catch (error) {

        console.error("Error loading Billboard data:", error);

        chartContainer.html(`
            <p class="loading-message">
                Unable to load the chart data.
                Check that the CSV file is in the project folder
                and that its filename is correct.
            </p>
        `);

    }

}


// ==========================================
// START VISUALIZATION
// ==========================================

createVisualization();
