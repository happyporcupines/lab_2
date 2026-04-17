// Newfoundland and Labrador bedrock age map and icicle chart.
window.onload = function () {
	// Base dimensions for the map and icicle canvases.
	var mapWidth = 800;
	var mapHeight = 560;
	var icicleWidth = 500;
	var icicleHeight = 560;
// Chronological order for eras and periods, used for sorting and color assignment
	var eraOrder = [
		"Precambrian",
		"Precambrian-Paleozoic",
		"Paleozoic",
		"Mesozoic",
		"Cenozoic",
		"Unknown"
	];
// The period order is more complex due to the presence of combined periods (e.g., "Paleoarchean-Neoarchean").
	var periodOrder = [
		"Paleoarchean",
		"Mesoarchean",
		"Mesoarchean-Neoarchean",
		"Neoarchean",
		"Paleoarchean-Neoarchean",
		"Neoarchean-Paleoproterozoic",
		"Paleoproterozoic",
		"Paleoproterozoic-Mesoproterozoic",
		"Mesoproterozoic",
		"Neoproterozoic",
		"Neoproterozoic-Cambrian",
		"Cambrian",
		"Cambrian-Ordovician",
		"Ordovician",
		"Ordovician-Silurian",
		"Silurian",
		"Silurian-Devonian",
		"Devonian",
		"Devonian-Carboniferous",
		"Carboniferous",
		"Permian",
		"Triassic",
		"Jurassic",
		"Cretaceous",
		"Paleogene",
		"Neogene",
		"Quaternary",
		"Unknown"
	];
    // Colors for eras and periods. Eras get a distinct color, while periods are colored with a categorical palette.
	var eraPalette = {
		"Precambrian": "#355070",
		"Precambrian-Paleozoic": "#6d597a",
		"Paleozoic": "#b56576",
		"Mesozoic": "#e56b6f",
		"Cenozoic": "#eaac8b",
		"Unknown": "#9aa4ad"
	};
    // A larger palette for periods, which will be assigned in order. If there are more periods than colors, 
    // the palette will repeat.
	var periodPalette = [
		"#264653", "#2a9d8f", "#8ab17d", "#e9c46a", "#f4a261", "#e76f51",
		"#577590", "#43aa8b", "#90be6d", "#f9c74f", "#f9844a", "#f3722c",
		"#4d908e", "#277da1", "#7f5539", "#6a994e", "#bc6c25", "#5e548e",
		"#8d99ae", "#9c6644", "#6d6875", "#588157", "#e07a5f", "#3d405b"
	];
// Create the main layout: a title, a description, and a two-column grid for the map and icicle chart.
	var wrapper = d3.select("body")
		.append("div")
		.style("max-width", "1320px")
		.style("margin", "0 auto");
// The title and description provide context for the visualization, while the grid layout organizes the map and chart side by side.
	wrapper.append("h1")
		.style("margin", "0 0 8px 0")
		.style("font-size", "2rem")
		.text("Newfoundland and Labrador Bedrock Age");
// The description gives users instructions on how to interact with the visualization, encouraging exploration of the data through 
// clicking on the icicle chart.
	wrapper.append("p")
		.style("margin", "0 0 16px 0")
		.style("color", "#4d4d4d")
		.text("Click an icicle to filter; click the same icicle again to reset.");

	var layout = wrapper.append("div")
		.style("display", "grid")
		.style("grid-template-columns", "minmax(800px, 1fr) minmax(500px, 1fr)")
		.style("gap", "18px")
		.style("align-items", "start")
		.style("overflow-x", "auto");

	// Left and right panel containers inside the grid.
	var mapPanel = layout.append("div");
	var chartPanel = layout.append("div");

	// Main map SVG and the group that holds all bedrock polygons.
	var mapSvg = mapPanel.append("svg")
		.attr("width", mapWidth)
		.attr("height", mapHeight)
		.style("background", "#fffdf8")
		.style("border", "1px solid #e7ddc7");

	var mapLayer = mapSvg.append("g");

	// Legend container for period color chips below the map.
	var mapLegend = mapPanel.append("div")
		.style("display", "flex")
		.style("flex-wrap", "wrap")
		.style("gap", "8px")
		.style("padding-top", "10px");

	// Icicle SVG is slightly taller to reserve a title row above chart contents.
	var icicleSvg = chartPanel.append("svg")
		.attr("width", icicleWidth)
		.attr("height", icicleHeight + 42)
		.style("background", "#fffdf8")
		.style("border", "1px solid #e7ddc7");

	// Static title label for the icicle chart panel.
	icicleSvg.append("text")
		.attr("x", 12)
		.attr("y", 24)
		.attr("font-size", 17)
		.attr("font-weight", 700)
		.text("Era / Period Icicle");

	// Group translated downward so blocks render below the icicle title text.
	var icicleLayer = icicleSvg.append("g").attr("transform", "translate(0,42)");

	// Shared tooltip used by both the map and icicle hover interactions.
	var tooltip = d3.select("body")
		.append("div")
		.style("position", "absolute")
		.style("pointer-events", "none")
		.style("opacity", 0)
		.style("background", "rgba(28, 28, 28, 0.92)")
		.style("color", "#f8f8f8")
		.style("padding", "8px 10px")
		.style("border-radius", "6px")
		.style("font-size", "13px")
		.style("line-height", "1.35");

	// Stores the current click-locked filter (era or period) across both views.
	var lockedSelection = null;

	// Load TopoJSON, normalize feature attributes, and initialize all visual components.
	d3.json("data/newf_lab_bedrock_s.topojson").then(function (topology) {
		// Use the first object in the topology as the geological polygon layer.
		var objectName = Object.keys(topology.objects)[0];
		var features = topojson.feature(topology, topology.objects[objectName]).features;

		// Cache cleaned era and period values directly on each feature for later use.
		features.forEach(function (feature) {
			var props = feature.properties || {};
			feature._era = normalizeValue(props.ERA);
			feature._period = normalizeValue(props.PERIOD);
		});

		// Build distinct sorted era values so color assignment follows chronology.
		var eraValues = Array.from(new Set(features.map(function (d) { return d._era; })));
		eraValues.sort(function (a, b) {
			return d3.ascending(getEraChronologyRank(a), getEraChronologyRank(b)) || d3.ascending(a, b);
		});

		// Era colors are fixed by the explicit era palette.
		var colorScale = d3.scaleOrdinal()
			.domain(eraValues)
			.range(eraValues.map(function (era) {
				return eraPalette[era] || "#718096";
			}));

		// Period colors are assigned from the larger reusable period palette.
		var periodValues = Array.from(new Set(features.map(function (d) { return d._period; }))).sort(d3.ascending);
		var periodColorScale = d3.scaleOrdinal()
			.domain(periodValues)
			.range(periodValues.map(function (period, i) {
				if (period === "Unknown") return "#9aa4ad";
				return periodPalette[i % periodPalette.length];
			}));

		// Base height on period rows so era blocks only grow by the periods they contain.
		icicleHeight = Math.max(760, periodValues.length * 30);
		icicleSvg
			.attr("width", icicleWidth)
			.attr("height", icicleHeight + 42);

		drawMap(features, periodColorScale);
		drawLegend(periodValues, periodColorScale);
		drawIcicle(features, colorScale, periodColorScale);
	}).catch(function (error) {
		// Surface loading failures to the page so users get immediate feedback.
		wrapper.append("p")
			.style("color", "#922")
			.style("font-weight", 600)
			.text("Could not load TopoJSON: " + error.message);
	});

	// Normalize null/blank/unknown values into a single canonical "Unknown" label.
	function normalizeValue(value) {
		if (value === null || value === undefined) return "Unknown";
		var cleaned = String(value).trim();
		if (cleaned === "") return "Unknown";
		if (cleaned.toLowerCase() === "unknown") return "Unknown";
		return cleaned;
	}

	// Render a compact legend showing period names and their corresponding map colors.
	function drawLegend(periodValues, colorScale) {
		mapLegend.append("div")
			.style("width", "100%")
			.style("font-size", "12px")
			.style("font-weight", 700)
			.style("margin-bottom", "4px")
			.text("Periods (map colors)");

		var chips = mapLegend.selectAll(".era-chip")
			.data(periodValues)
			.enter()
			.append("div")
			.attr("class", "era-chip")
			.style("display", "inline-flex")
			.style("align-items", "center")
			.style("gap", "6px")
			.style("border", "1px solid #ded6c2")
			.style("padding", "4px 8px")
			.style("border-radius", "999px")
			.style("background", "#fff");

		chips.append("span")
			.style("display", "inline-block")
			.style("width", "10px")
			.style("height", "10px")
			.style("border-radius", "50%")
			.style("background", function (d) { return colorScale(d); });

		chips.append("span")
			.style("font-size", "12px")
			.text(function (d) { return d; });
	}

	// Draw bedrock polygons, wire hover behavior, and coordinate cross-highlighting with icicle nodes.
	function drawMap(features, periodColorScale) {
		// The geology file stores projected planar coordinates, not lon/lat.
		var projection = d3.geoIdentity().reflectY(true).fitSize([mapWidth, mapHeight], {
			type: "FeatureCollection",
			features: features
		});

		var path = d3.geoPath().projection(projection);

		mapLayer.selectAll(".bedrock")
			.data(features)
			.enter()
			.append("path")
			.attr("class", "bedrock")
			.attr("d", path)
			.attr("fill", function (d) { return periodColorScale(d._period); })
			.attr("stroke", "#fffdf8")
			.attr("stroke-width", 0.25)
			.style("cursor", "pointer")
			.on("mouseenter", function (event, d) {
				// Hovering a map polygon focuses its matching era/period branch in the icicle.
				setMapHighlight(function (f) { return f === d; });
				setIcicleHighlight(function (node) {
					return (node.depth === 1 && node.data.name === d._era) ||
						(node.depth === 2 && node.data.name === d._period && node.parent && node.parent.data.name === d._era);
				});

				// Tooltip reflects the hovered polygon's cleaned era/period attributes.
				tooltip
					.style("opacity", 1)
					.html("<strong>Era:</strong> " + d._era + "<br><strong>Period:</strong> " + d._period);
			})
			.on("mousemove", function (event) {
				// Keep tooltip offset from the cursor to avoid occluding target geometry.
				tooltip
					.style("left", (event.pageX + 12) + "px")
					.style("top", (event.pageY - 16) + "px");
			})
			.on("mouseleave", function () {
				// Revert transient hover styles when pointer leaves a polygon.
				clearHighlights();
			});
	}

	// Build the icicle hierarchy (era -> period), render nodes, and support zoom/filter interactions.
	function drawIcicle(features, colorScale, periodColorScale) {
		// Tracks which era is currently expanded in the icicle view.
		var activeEra = null;

		// Count polygons by era and period to build the hierarchy values.
		var grouped = d3.rollup(
			features,
			function (arr) { return arr.length; },
			function (d) { return d._era; },
			function (d) { return d._period; }
		);

		// Convert rollup output to nested hierarchy data and sort chronologically.
		var hierarchyData = {
			name: "Bedrock",
			children: Array.from(grouped, function (eraEntry) {
				return {
					name: eraEntry[0],
					children: Array.from(eraEntry[1], function (periodEntry) {
						return {
							name: periodEntry[0],
							value: periodEntry[1]
						};
					}).sort(function (a, b) {
						return d3.ascending(getPeriodChronologyRank(a.name), getPeriodChronologyRank(b.name)) || d3.ascending(a.name, b.name);
					})
				};
			}).sort(function (a, b) {
				return d3.ascending(getEraChronologyRank(a.name), getEraChronologyRank(b.name)) || d3.ascending(a.name, b.name);
			})
		};

		// Build hierarchy geometry with one unit per period so period rows are evenly sized.
		var root = d3.hierarchy(hierarchyData)
			.sum(function (d) {
				return d.children ? 0 : 1;
			});

		// Preserve real polygon totals for hover tooltips after decoupling layout from counts.
		root.eachAfter(function (node) {
			node.polygonCount = node.children
				? node.children.reduce(function (sum, child) { return sum + (child.polygonCount || 0); }, 0)
				: (node.data.value || 0);
		});

		// Partition uses [height, width] and yields x/y bounds for each node rectangle.
		d3.partition().size([icicleHeight, icicleWidth])(root);

		// Keep an initial "current" geometry snapshot used during animated zoom transitions.
		root.each(function (d) {
			d.current = d;
		});

		// Render only era and period levels (depth 1 and 2), skipping root depth 0.
		var blocks = icicleLayer.selectAll("g.block")
			.data(root.descendants().filter(function (d) { return d.depth > 0 && d.depth <= 2; }))
			.enter()
			.append("g")
			.attr("class", "block")
			.attr("transform", function (d) {
				return "translate(" + d.y0 + "," + d.x0 + ")";
			});

		blocks.append("rect")
			.attr("class", "icicle-rect")
			.attr("width", function (d) { return Math.max(0, d.y1 - d.y0 - 1); })
			.attr("height", function (d) { return Math.max(0, d.x1 - d.x0 - 1); })
			.attr("fill", function (d) {
				return d.depth === 1 ? colorScale(d.data.name) : periodColorScale(d.data.name);
			})
			.attr("stroke", "#fffdf8")
			.attr("stroke-width", 1)
			.style("cursor", "pointer")
			.on("mouseenter", function (event, d) {
				// Hover in icicle highlights its branch and synchronized map polygons.
				setIcicleHighlight(function (n) {
					if (d.depth === 1) {
						return n.depth === 1 && n.data.name === d.data.name;
					}
					return (n.depth === 1 && n.data.name === d.parent.data.name) ||
						(n.depth === 2 && n.data.name === d.data.name && n.parent && n.parent.data.name === d.parent.data.name);
				});

				if (d.depth === 1) {
					setMapHighlight(function (f) {
						return f._era === d.data.name;
					});
				} else {
					setMapHighlight(function (f) {
						return f._era === d.parent.data.name && f._period === d.data.name;
					});
				}

				// Tooltip shows hierarchy level name and polygon count at that node.
				var count = d.polygonCount || 0;
				tooltip
					.style("opacity", 1)
					.html("<strong>" + (d.depth === 1 ? "Era" : "Period") + ":</strong> " + d.data.name + "<br><strong>Polygons:</strong> " + count);
			})
			.on("mousemove", function (event) {
				// Reposition tooltip while preserving a small cursor offset.
				tooltip
					.style("left", (event.pageX + 12) + "px")
					.style("top", (event.pageY - 16) + "px");
			})
			.on("mouseleave", function () {
				// Restore locked or default state after icicle hover exits.
				clearHighlights();
			})
			.on("click", function (event, d) {
				// Prevent background click-reset and toggle lock/zoom based on clicked node.
				event.stopPropagation();

				var clickedSelection = getSelectionFromIcicleNode(d);
				var toggledOff = isSameSelection(lockedSelection, clickedSelection) ||
					(d.depth === 1 && lockedSelection && lockedSelection.era === d.data.name) ||
					(d.depth === 1 && !lockedSelection && activeEra && activeEra.data.name === d.data.name);

				lockedSelection = toggledOff ? null : clickedSelection;

				if (d.depth === 1) {
					if (toggledOff && activeEra && activeEra.data.name === d.data.name) {
						activeEra = null;
						zoomIcicle(root);
					} else {
						activeEra = d;
						zoomIcicle(d);
					}
				} else if (d.depth === 2) {
					if (!activeEra || activeEra.data.name !== d.parent.data.name) {
						activeEra = d.parent;
						zoomIcicle(d.parent);
					}
				}

				applyLockedFilterState();
			});

		// Labels are wrapped manually so long period names remain readable in narrow nodes.
		blocks.append("text")
			.attr("class", "icicle-label")
			.attr("x", 6)
			.attr("y", 14)
			.attr("fill", function (d) {
				var fillColor = d.depth === 1 ? colorScale(d.data.name) : periodColorScale(d.data.name);
				return getReadableTextColor(fillColor);
			})
			.attr("font-size", 11)
			.attr("font-weight", 600)
			.style("pointer-events", "none")
			.attr("display", function (d) {
				return labelFits(d) ? null : "none";
			})
			.each(function (d) {
				applyWrappedLabel(d3.select(this), d, false);
			});

		// Clicking empty icicle space clears lock and zooms back out to full hierarchy.
		icicleSvg.on("click", function () {
			lockedSelection = null;
			activeEra = null;
			zoomIcicle(root);
			applyLockedFilterState();
		});

		// Animate icicle zoom to root, era, or period context while maintaining readable rows.
		function zoomIcicle(targetNode) {
			var focus = targetNode || root;

			// Compute each node's target geometry relative to the current focus region.
			root.each(function (d) {
				d.target = {
					x0: ((d.x0 - focus.x0) / (focus.x1 - focus.x0)) * icicleHeight,
					x1: ((d.x1 - focus.x0) / (focus.x1 - focus.x0)) * icicleHeight,
					y0: d.y0 - focus.y0,
					y1: d.y1 - focus.y0
				};
			});

			// When an era is focused, evenly spread its periods into minimum-height rows.
			if (focus.depth === 1 && focus.children && focus.children.length) {
				var periodCount = focus.children.length;
				var minRowHeight = 22;
				var pad = 1;
				var totalPadding = pad * (periodCount - 1);
				var availableHeight = Math.max(icicleHeight - totalPadding, periodCount * minRowHeight);
				var rowHeight = availableHeight / periodCount;

				focus.children.forEach(function (child, i) {
					var top = i * (rowHeight + pad);
					var bottom = top + rowHeight;
					child.target.x0 = top;
					child.target.x1 = bottom;
				});
			}

			// Transition group positions to target coordinates.
			blocks.transition()
				.duration(650)
				.attr("transform", function (d) {
					var t = d.target;
					return "translate(" + t.y0 + "," + t.x0 + ")";
				});

			// Resize/hide rectangles based on focus and visible clipping bounds.
			blocks.select("rect")
				.transition()
				.duration(650)
				.attr("width", function (d) {
					var t = d.target;
					return Math.max(0, t.y1 - t.y0 - 1);
				})
				.attr("height", function (d) {
					var t = d.target;
					return Math.max(0, t.x1 - t.x0 - 1);
				})
				.attr("display", function (d) {
					var t = d.target;
					if (focus.depth === 1 && d.depth === 1 && d.data.name !== focus.data.name) {
						return "none";
					}
					if (focus.depth === 1 && d.depth === 2 && (!d.parent || d.parent.data.name !== focus.data.name)) {
						return "none";
					}
					return (t.x1 <= 0 || t.x0 >= icicleHeight || t.y1 <= 0 || t.y0 >= icicleWidth) ? "none" : null;
				});

			// Re-evaluate label visibility and wrapping after transition completes.
			blocks.select("text")
				.transition()
				.duration(650)
				.attr("display", function (d) {
					var t = d.target;
					if (focus.depth === 1 && d.depth === 1 && d.data.name !== focus.data.name) {
						return "none";
					}
					if (focus.depth === 1 && d.depth === 2 && (!d.parent || d.parent.data.name !== focus.data.name)) {
						return "none";
					}
					if (focus.depth === 1 && d.depth === 2 && d.parent && d.parent.data.name === focus.data.name) {
						return null;
					}
					return (t.y1 - t.y0 > 70 && t.x1 - t.x0 > 14) ? null : "none";
				})
				.on("end", function (d) {
					var label = d3.select(this);
					if (label.attr("display") === "none") {
						return;
					}
					applyWrappedLabel(label, d, true);
				});

			// Promote target geometry to current geometry for subsequent transitions.
			root.each(function (d) {
				d.current = d.target;
			});
		}
	}

	// Highlight map polygons that satisfy both the active lock and transient hover predicate.
	function setMapHighlight(predicate) {
		mapLayer.selectAll(".bedrock")
			.classed("is-dim", function (d) {
				return !matchesFeatureSelection(d, lockedSelection) || !predicate(d);
			})
			.classed("is-focus", function (d) {
				return matchesFeatureSelection(d, lockedSelection) && predicate(d);
			})
			.attr("display", function (d) {
				return matchesFeatureSelection(d, lockedSelection) ? null : "none";
			})
			.attr("opacity", function (d) {
				if (!matchesFeatureSelection(d, lockedSelection)) {
					return 0;
				}
				return predicate(d) ? 1 : 0.22;
			})
			.attr("stroke", function (d) {
				return (matchesFeatureSelection(d, lockedSelection) && predicate(d)) ? "#121212" : "#fffdf8";
			})
			.attr("stroke-width", function (d) {
				return (matchesFeatureSelection(d, lockedSelection) && predicate(d)) ? 1 : 0.25;
			});
	}

	// Highlight icicle nodes that satisfy both the active lock and transient hover predicate.
	function setIcicleHighlight(predicate) {
		icicleLayer.selectAll(".icicle-rect")
			.classed("is-dim", function (d) {
				return !matchesIcicleNodeSelection(d, lockedSelection) || !predicate(d);
			})
			.classed("is-focus", function (d) {
				return matchesIcicleNodeSelection(d, lockedSelection) && predicate(d);
			})
			.attr("opacity", function (d) {
				if (!matchesIcicleNodeSelection(d, lockedSelection)) {
					return 0.12;
				}
				return predicate(d) ? 1 : 0.24;
			})
			.attr("stroke", function (d) {
				return (matchesIcicleNodeSelection(d, lockedSelection) && predicate(d)) ? "#121212" : "#fffdf8";
			})
			.attr("stroke-width", function (d) {
				return (matchesIcicleNodeSelection(d, lockedSelection) && predicate(d)) ? 1.5 : 1;
			});
	}

	// Clear hover-only states, but preserve lock state if one is currently active.
	function clearHighlights() {
		if (lockedSelection) {
			applyLockedFilterState();
			tooltip.style("opacity", 0);
			return;
		}

		mapLayer.selectAll(".bedrock")
			.classed("is-dim", false)
			.classed("is-focus", false)
			.attr("display", null)
			.attr("opacity", 1)
			.attr("stroke", "#fffdf8")
			.attr("stroke-width", 0.25);

		icicleLayer.selectAll(".icicle-rect")
			.classed("is-dim", false)
			.classed("is-focus", false)
			.attr("opacity", 1)
			.attr("stroke", "#fffdf8")
			.attr("stroke-width", 1);

		tooltip.style("opacity", 0);
	}

	// Apply the persistent filter lock to both map and icicle after click selections.
	function applyLockedFilterState() {
		if (!lockedSelection) {
			mapLayer.selectAll(".bedrock")
				.classed("is-dim", false)
				.classed("is-focus", false)
				.attr("display", null)
				.attr("opacity", 1)
				.attr("stroke", "#fffdf8")
				.attr("stroke-width", 0.25);

			icicleLayer.selectAll(".icicle-rect")
				.classed("is-dim", false)
				.classed("is-focus", false)
				.attr("opacity", 1)
				.attr("stroke", "#fffdf8")
				.attr("stroke-width", 1);
			return;
		}

		mapLayer.selectAll(".bedrock")
			.classed("is-dim", false)
			.classed("is-focus", false)
			.attr("display", function (d) {
				return matchesFeatureSelection(d, lockedSelection) ? null : "none";
			})
			.attr("opacity", function (d) {
				return matchesFeatureSelection(d, lockedSelection) ? 1 : 0;
			})
			.attr("stroke", "#fffdf8")
			.attr("stroke-width", 0.25);

		icicleLayer.selectAll(".icicle-rect")
			.classed("is-dim", false)
			.classed("is-focus", false)
			.attr("opacity", function (d) {
				return matchesIcicleNodeSelection(d, lockedSelection) ? 1 : 0.24;
			})
			.attr("stroke", function (d) {
				return matchesIcicleNodeSelection(d, lockedSelection) ? "#121212" : "#fffdf8";
			})
			.attr("stroke-width", function (d) {
				return matchesIcicleNodeSelection(d, lockedSelection) ? 1.5 : 1;
			});
	}

	// Convert a clicked icicle node into a normalized lock-selection object.
	function getSelectionFromIcicleNode(node) {
		if (node.depth === 1) {
			return {
				type: "era",
				era: node.data.name
			};
		}

		return {
			type: "period",
			era: node.parent ? node.parent.data.name : "Unknown",
			period: node.data.name
		};
	}

	// Compare two selection objects for semantic equality.
	function isSameSelection(a, b) {
		if (!a && !b) return true;
		if (!a || !b) return false;
		if (a.type !== b.type) return false;
		if (a.era !== b.era) return false;
		if (a.type === "period") return a.period === b.period;
		return true;
	}

	// Check whether a map feature passes the current lock-selection filter.
	function matchesFeatureSelection(feature, selection) {
		if (!selection) return true;
		if (selection.type === "era") {
			return feature._era === selection.era;
		}
		return feature._era === selection.era && feature._period === selection.period;
	}

	// Check whether an icicle node belongs to the currently locked era/period branch.
	function matchesIcicleNodeSelection(node, selection) {
		if (!selection) return true;
		if (selection.type === "era") {
			return (node.depth === 1 && node.data.name === selection.era) ||
				(node.depth === 2 && node.parent && node.parent.data.name === selection.era);
		}

		return (node.depth === 1 && node.data.name === selection.era) ||
			(node.depth === 2 && node.parent && node.parent.data.name === selection.era && node.data.name === selection.period);
	}

	// Gate label rendering to nodes with enough interior room for readable text.
	function labelFits(node) {
		return (node.y1 - node.y0) > 92 && (node.x1 - node.x0) > 14;
	}

	// Wrap and truncate labels manually to fit dynamic icicle cell dimensions.
	function applyWrappedLabel(textSelection, node, useTarget) {
		var dims = useTarget ? node.target : node;
		var boxWidth = Math.max(0, (dims.y1 - dims.y0) - 10);
		var boxHeight = Math.max(0, (dims.x1 - dims.x0) - 6);

		textSelection.text(null);

		if (boxWidth < 28 || boxHeight < 12) {
			return;
		}

		var words = splitLabelWords(node.data.name);
		var lineHeight = 12;
		var maxLines = Math.max(1, Math.floor(boxHeight / lineHeight));
		var lines = [];
		var line = "";

		words.forEach(function (word) {
			var probe = line ? (line + " " + word) : word;
			var tester = textSelection.append("tspan").text(probe);
			var tooWide = tester.node().getComputedTextLength() > boxWidth;
			tester.remove();

			if (!tooWide || !line) {
				line = probe;
				return;
			}

			lines.push(line);
			line = word;
		});

		if (line) {
			lines.push(line);
		}

		if (lines.length > maxLines) {
			lines = lines.slice(0, maxLines);
			lines[maxLines - 1] = trimToEllipsis(textSelection, lines[maxLines - 1], boxWidth);
		}

		lines.forEach(function (lineText, i) {
			textSelection.append("tspan")
				.attr("x", 6)
				.attr("dy", i === 0 ? "0.95em" : "1.05em")
				.text(lineText);
		});
	}

	// Prefer splitting on hyphens first so compound geologic names break cleanly.
	function splitLabelWords(label) {
		var chunks = String(label).split("-");
		if (chunks.length === 1) {
			return String(label).split(/\s+/).filter(Boolean);
		}

		return chunks.map(function (chunk, i) {
			if (i < chunks.length - 1) {
				return chunk + "-";
			}
			return chunk;
		}).filter(Boolean);
	}

	// Trim the final label line and append ellipsis until it fits available width.
	function trimToEllipsis(textSelection, lineText, maxWidth) {
		var result = lineText;
		var ellipsis = "...";

		var tester = textSelection.append("tspan");
		tester.text(result);
		if (tester.node().getComputedTextLength() <= maxWidth) {
			tester.remove();
			return result;
		}

		while (result.length > 1) {
			result = result.slice(0, -1);
			tester.text(result + ellipsis);
			if (tester.node().getComputedTextLength() <= maxWidth) {
				tester.remove();
				return result + ellipsis;
			}
		}

		tester.remove();
		return ellipsis;
	}

	// Choose white or near-black text using WCAG-style relative luminance contrast.
	function getReadableTextColor(fill) {
		var c = d3.color(fill);
		if (!c) return "#ffffff";

		function channelToLinear(v) {
			var s = v / 255;
			return s <= 0.04045 ? (s / 12.92) : Math.pow((s + 0.055) / 1.055, 2.4);
		}

		function luminanceFromColor(color) {
			var r = channelToLinear(color.r);
			var g = channelToLinear(color.g);
			var b = channelToLinear(color.b);
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		}

		function contrastRatio(l1, l2) {
			var lighter = Math.max(l1, l2);
			var darker = Math.min(l1, l2);
			return (lighter + 0.05) / (darker + 0.05);
		}

		var bgLum = luminanceFromColor(c);
		var whiteContrast = contrastRatio(bgLum, 1);
		var blackContrast = contrastRatio(bgLum, 0);
		return blackContrast >= whiteContrast ? "#111111" : "#ffffff";
	}

	// Sum helper retained for potential hierarchy aggregations/diagnostics.
	function sumChildren(node) {
		return (node.children || []).reduce(function (sum, child) {
			return sum + (child.value || 0);
		}, 0);
	}

	// Map an era name to chronological rank for deterministic sorting.
	function getEraChronologyRank(eraName) {
		var idx = eraOrder.indexOf(eraName);
		return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
	}

	// Map a period label to rank, including support for combined period names.
	function getPeriodChronologyRank(periodName) {
		var idx = periodOrder.indexOf(periodName);
		if (idx !== -1) {
			return idx;
		}

		var parts = String(periodName).split("-").map(function (s) { return s.trim(); }).filter(Boolean);
		if (parts.length > 1) {
			var ranked = parts
				.map(function (part) { return periodOrder.indexOf(part); })
				.filter(function (rank) { return rank !== -1; });

			if (ranked.length) {
				return d3.mean(ranked);
			}
		}

		if (String(periodName).toLowerCase() === "unknown") {
			return Number.MAX_SAFE_INTEGER - 1;
		}

		return Number.MAX_SAFE_INTEGER;
	}

	// Tiny float comparison helper retained for transition/math edge-case checks.
	function almostEqual(a, b) {
		return Math.abs(a - b) < 0.000001;
	}
};
