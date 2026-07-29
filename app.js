/**
 * Myanmar Earthquake & Tectonic Interactive Web Map
 * Powered by Leaflet.js
 */

// Earthquake Event Specs (from quake.jpg)
const QUAKE_DATA = {
  lat: 22.05,
  lng: 96.02,
  magnitude: 4.5,
  magnitudeType: "Slight",
  depthKm: 15,
  dateStr: "29.7.2026",
  timeStr: "20:32:45",
  timeZone: "MST",
  region: "About (6) miles NW of Aungmyaythazan (Mandalay Region)",
  agency: "Department of Meteorology and Hydrology (DMH) - Nay Pyi Taw",
  phone: "067-3411269",
  website: "https://www.moezala.gov.mm/"
};

// Global Map State
let map;
let tectonicLayer = null;
let quakeMarker = null;
let distanceRingsGroup = null;
let mmiCircleGroup = null;
let rawGeojsonData = null;

// Basemap Tile Providers
const BASEMAPS = {
  dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    subdomains: 'abcd',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
  }),
  satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
  }),
  topo: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17,
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap'
  }),
  light: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    subdomains: 'abcd',
    attribution: '&copy; OpenStreetMap &copy; CARTO'
  })
};

let currentBasemap = BASEMAPS.dark;

// Initialize Map
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  setupEventListeners();
  loadTectonicGeojson();
});

function initMap() {
  // Center map around the epicenter (22.05, 96.02)
  map = L.map('map', {
    center: [QUAKE_DATA.lat, QUAKE_DATA.lng],
    zoom: 9,
    zoomControl: false,
    layers: [currentBasemap]
  });

  // Add zoom control at top right
  L.control.zoom({ position: 'topright' }).addTo(map);

  // Render Quake Epicenter Marker with animated ripples
  renderQuakeEpicenter();

  // Render Radius Buffer Distance Rings (25km, 50km, 100km)
  renderDistanceRings();
}

/**
 * Render Earthquake Epicenter Pulsing Marker & Interactive Popup
 */
function renderQuakeEpicenter() {
  const customPulseIcon = L.divIcon({
    className: 'custom-pulse-container',
    html: `
      <div class="pulse-marker">
        <div class="pulse-ring"></div>
        <div class="pulse-ring pulse-ring-delayed"></div>
        <div class="pulse-core"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

  quakeMarker = L.marker([QUAKE_DATA.lat, QUAKE_DATA.lng], { icon: customPulseIcon }).addTo(map);

  const popupContent = `
    <div class="popup-card">
      <div class="popup-title">💥 Earthquake Epicenter</div>
      <div class="popup-row">
        <span class="key">Magnitude:</span>
        <span class="val" style="color: #ff3b30; font-weight: 800;">${QUAKE_DATA.magnitude} (${QUAKE_DATA.magnitudeType})</span>
      </div>
      <div class="popup-row">
        <span class="key">Depth:</span>
        <span class="val">${QUAKE_DATA.depthKm} km</span>
      </div>
      <div class="popup-row">
        <span class="key">Date & Time:</span>
        <span class="val">${QUAKE_DATA.dateStr} @ ${QUAKE_DATA.timeStr} ${QUAKE_DATA.timeZone}</span>
      </div>
      <div class="popup-row">
        <span class="key">Coordinates:</span>
        <span class="val">${QUAKE_DATA.lat}°N, ${QUAKE_DATA.lng}°E</span>
      </div>
      <div class="popup-row">
        <span class="key">Location:</span>
        <span class="val" style="text-align: right; max-width: 140px;">${QUAKE_DATA.region}</span>
      </div>
      <div style="margin-top: 6px; text-align: center;">
        <button class="btn btn-primary" onclick="openOriginalImageModal()" style="width: 100%; font-size: 0.75rem; padding: 6px;">
          <i class="fa-solid fa-file-image"></i> View DMH Official Card
        </button>
      </div>
    </div>
  `;

  quakeMarker.bindPopup(popupContent, { maxWidth: 280 });
}

/**
 * Render Distance Buffer Rings around Epicenter
 */
function renderDistanceRings() {
  distanceRingsGroup = L.layerGroup().addTo(map);

  const ringDistances = [
    { radiusKm: 25, color: '#00f2fe', label: '25 km Radius' },
    { radiusKm: 50, color: '#3b82f6', label: '50 km Radius' },
    { radiusKm: 100, color: '#8b5cf6', label: '100 km Radius' }
  ];

  ringDistances.forEach(ring => {
    const circle = L.circle([QUAKE_DATA.lat, QUAKE_DATA.lng], {
      radius: ring.radiusKm * 1000,
      color: ring.color,
      weight: 1.5,
      dashArray: '5, 8',
      fillColor: ring.color,
      fillOpacity: 0.03
    });
    
    circle.bindTooltip(`${ring.label} (${ring.radiusKm} km)`, {
      permanent: false,
      direction: 'top',
      className: 'ring-tooltip'
    });

    distanceRingsGroup.addLayer(circle);
  });
}

/**
 * Load and Render Myanmar Tectonic Map GeoJSON
 * Unified, unclassified lineament styling per user instruction
 */
function loadTectonicGeojson() {
  fetch('Myanmar_Tectonic_Map_2011.geojson')
    .then(response => response.json())
    .then(data => {
      rawGeojsonData = data;
      renderTectonicLayer(data);
      calculateNearestFault(data);
    })
    .catch(err => {
      console.error('Error loading tectonic GeoJSON:', err);
    });
}

function renderTectonicLayer(geojson) {
  if (tectonicLayer) {
    map.removeLayer(tectonicLayer);
  }

  const weight = parseFloat(document.getElementById('lineWidthSlider').value) || 2;
  const opacity = parseFloat(document.getElementById('lineOpacitySlider').value) || 0.85;

  // Unified Unclassified Line Style (Neon Coral / Amber Sunset)
  const defaultStyle = {
    color: '#ff6b4a',
    weight: weight,
    opacity: opacity,
    lineCap: 'round',
    lineJoin: 'round'
  };

  tectonicLayer = L.geoJSON(geojson, {
    style: defaultStyle,
    onEachFeature: (feature, layer) => {
      // Hover effects
      layer.on({
        mouseover: (e) => {
          const l = e.target;
          l.setStyle({
            color: '#00f2fe',
            weight: weight + 2,
            opacity: 1
          });
          if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
            l.bringToFront();
          }
        },
        mouseout: (e) => {
          tectonicLayer.resetStyle(e.target);
        },
        click: (e) => {
          const props = feature.properties || {};
          const name = props.NAME || props.SEGMENT || "Tectonic Lineament (Unclassified)";
          const type = props.TYPE_DESCR || "Tectonic Fault / Lineament";
          const distToQuake = getDistanceToFeature(QUAKE_DATA.lat, QUAKE_DATA.lng, feature);

          const content = `
            <div class="popup-card">
              <div class="popup-title" style="color: #ff6b4a;">⚡ ${name}</div>
              <div class="popup-row"><span class="key">Classification:</span><span class="val">Unclassified Lineament</span></div>
              ${props.NAME ? `<div class="popup-row"><span class="key">Name:</span><span class="val">${props.NAME}</span></div>` : ''}
              ${props.SEGMENT ? `<div class="popup-row"><span class="key">Segment:</span><span class="val">${props.SEGMENT}</span></div>` : ''}
              ${props.TYPE_DESCR ? `<div class="popup-row"><span class="key">Tectonic Type:</span><span class="val">${props.TYPE_DESCR}</span></div>` : ''}
              <div class="popup-row"><span class="key">Dist to Epicenter:</span><span class="val" style="color: #00f2fe;">${distToQuake.toFixed(2)} km</span></div>
            </div>
          `;
          L.popup()
            .setLatLng(e.latlng)
            .setContent(content)
            .openOn(map);
        }
      });
    }
  }).addTo(map);

  // Update total count UI
  document.getElementById('statTotalLines').innerText = geojson.features ? geojson.features.length : 0;
}

/**
 * Calculate Nearest Tectonic Lineament to Epicenter
 */
function calculateNearestFault(geojson) {
  let minDistance = Infinity;
  let nearestFeature = null;

  geojson.features.forEach(feature => {
    const d = getDistanceToFeature(QUAKE_DATA.lat, QUAKE_DATA.lng, feature);
    if (d < minDistance) {
      minDistance = d;
      nearestFeature = feature;
    }
  });

  const distEl = document.getElementById('statNearestDist');
  if (distEl) {
    distEl.innerText = `${minDistance.toFixed(2)} km`;
  }
}

// Haversine formula to compute point-to-line/coordinates distance
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getDistanceToFeature(lat, lng, feature) {
  let minD = Infinity;
  const geom = feature.geometry;
  if (!geom) return minD;

  if (geom.type === 'LineString') {
    geom.coordinates.forEach(pt => {
      const d = haversineDistance(lat, lng, pt[1], pt[0]);
      if (d < minD) minD = d;
    });
  } else if (geom.type === 'MultiLineString') {
    geom.coordinates.forEach(line => {
      line.forEach(pt => {
        const d = haversineDistance(lat, lng, pt[1], pt[0]);
        if (d < minD) minD = d;
      });
    });
  }
  return minD;
}

/**
 * UI Event Listeners & Interactions
 */
function setupEventListeners() {
  // Sidebar Toggle
  const sidebar = document.getElementById('sidebar');
  const closeSidebarBtn = document.getElementById('closeSidebarBtn');
  const openSidebarBtn = document.getElementById('openSidebarBtn');

  closeSidebarBtn.addEventListener('click', () => {
    sidebar.classList.add('collapsed');
    openSidebarBtn.style.display = 'flex';
  });

  openSidebarBtn.addEventListener('click', () => {
    sidebar.classList.remove('collapsed');
    openSidebarBtn.style.display = 'none';
  });

  // Action Buttons
  document.getElementById('btnFlyEpicenter').addEventListener('click', flyToEpicenter);
  document.getElementById('btnFitBounds').addEventListener('click', fitTectonicBounds);
  document.getElementById('btnViewCard').addEventListener('click', openOriginalImageModal);
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);

  // Modal Backdrop Click to close
  document.getElementById('modalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });

  // Layer Toggles
  document.getElementById('toggleTectonicLines').addEventListener('change', (e) => {
    if (e.target.checked) {
      if (tectonicLayer && !map.hasLayer(tectonicLayer)) map.addLayer(tectonicLayer);
    } else {
      if (tectonicLayer && map.hasLayer(tectonicLayer)) map.removeLayer(tectonicLayer);
    }
  });

  document.getElementById('toggleEpicenter').addEventListener('change', (e) => {
    if (e.target.checked) {
      if (quakeMarker && !map.hasLayer(quakeMarker)) map.addLayer(quakeMarker);
    } else {
      if (quakeMarker && map.hasLayer(quakeMarker)) map.removeLayer(quakeMarker);
    }
  });

  document.getElementById('toggleRings').addEventListener('change', (e) => {
    if (e.target.checked) {
      if (distanceRingsGroup && !map.hasLayer(distanceRingsGroup)) map.addLayer(distanceRingsGroup);
    } else {
      if (distanceRingsGroup && map.hasLayer(distanceRingsGroup)) map.removeLayer(distanceRingsGroup);
    }
  });

  // Sliders
  document.getElementById('lineWidthSlider').addEventListener('input', updateLineStyle);
  document.getElementById('lineOpacitySlider').addEventListener('input', updateLineStyle);

  // Basemap Switcher Buttons
  document.querySelectorAll('.basemap-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.basemap-btn').forEach(b => b.classList.remove('active'));
      const target = e.currentTarget;
      target.classList.add('active');
      const baseKey = target.getAttribute('data-base');
      switchBasemap(baseKey);
    });
  });
}

function updateLineStyle() {
  const width = parseFloat(document.getElementById('lineWidthSlider').value);
  const opacity = parseFloat(document.getElementById('lineOpacitySlider').value);
  document.getElementById('lineWidthVal').innerText = `${width}px`;
  document.getElementById('lineOpacityVal').innerText = opacity.toFixed(2);

  if (tectonicLayer) {
    tectonicLayer.setStyle({
      weight: width,
      opacity: opacity
    });
  }
}

function switchBasemap(key) {
  if (BASEMAPS[key]) {
    map.removeLayer(currentBasemap);
    currentBasemap = BASEMAPS[key];
    map.addLayer(currentBasemap);
    currentBasemap.bringToBack();
  }
}

function flyToEpicenter() {
  map.flyTo([QUAKE_DATA.lat, QUAKE_DATA.lng], 11, {
    duration: 1.5,
    easeLinearity: 0.25
  });
  if (quakeMarker) {
    setTimeout(() => quakeMarker.openPopup(), 1600);
  }
}

function fitTectonicBounds() {
  if (tectonicLayer) {
    map.fitBounds(tectonicLayer.getBounds(), { padding: [30, 30] });
  }
}

function openOriginalImageModal() {
  const modal = document.getElementById('modalBackdrop');
  modal.classList.add('active');
}

function closeModal() {
  const modal = document.getElementById('modalBackdrop');
  modal.classList.remove('active');
}
