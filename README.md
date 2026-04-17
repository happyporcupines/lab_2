# Lab 2: Newfoundland and Labrador Bedrock Age Visualization

This project outputs a browser-based, interactive geologic visualization built with D3 and TopoJSON.

## What You See

- A choropleth-style map of Newfoundland and Labrador bedrock polygons.
- Polygons are colored by `PERIOD` values from the TopoJSON dataset.
- A legend below the map listing all period categories and their map colors.
- An icicle chart on the right showing hierarchical counts: `Era -> Period`.
- A tooltip that displays details while hovering map polygons or icicle nodes.

## Interactions

- Hover a map polygon:
	Highlights the matching era/period branch in the icicle chart.
- Hover an icicle block:
	Highlights matching polygons on the map.
- Click an era block in the icicle:
	Filters the map to that era and zooms the icicle into that era's periods.
- Click a period block in the icicle:
	Filters to that specific era-period combination.
- Click the same selected block again, or click empty icicle space:
	Clears the filter and resets the full view.

## Data

- Source file: `data/newf_lab_bedrock_s.topojson`
- Key attributes used per polygon:
	- `ERA`
	- `PERIOD`
- Missing/blank values are normalized to `Unknown`.

## Project Structure

- `index.html`: Loads D3, TopoJSON, and the visualization script.
- `js/lab_2.js`: Main logic for layout, map rendering, icicle chart, tooltips, and interactions.
- `css/style.css`: Base styling.
- `lib/d3.v7.js`: D3 library.
- `lib/topojson.js`: TopoJSON client library.

## Run Locally

Because the page loads local JSON data, open it through a local server (not `file://`).

Example:

```bash
cd "/home/happyporcupine/VS Projects/Lab2"
python -m http.server 8000
```

Then open:

- `http://127.0.0.1:8000/index.html`


