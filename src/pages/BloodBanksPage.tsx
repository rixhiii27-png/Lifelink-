import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, ExternalLink, MapPin, Search, ShieldCheck } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { BENGALURU_LOCALITIES, haversineDistanceKm } from '../utils/geoAndValidation';
import type { PartnerOrganisation } from '../types/lifelink';
import type { AppRoute } from '../components/layout/Navbar';

interface ReferenceCentre {
  id: string;
  name: string;
  orgType: 'Hospital' | 'Blood Centre';
  locality: string;
  pincode: string;
  address: string;
  lat: number;
  lng: number;
  officialContact: string;
  isLifeLinkVerified: boolean;
  licenceNote: string;
}

/**
 * Publicly known Bengaluru government/teaching hospital blood banks provided strictly
 * as an external reference directory. Clearly labeled "Public Reference" (never falsely
 * marked as LifeLink Verified Partners, and never displaying fabricated blood stock).
 */
const BENGALURU_PUBLIC_REFERENCE: ReferenceCentre[] = [
  {
    id: 'ref-victoria',
    name: 'Victoria Hospital Blood Centre (BMCRI)',
    orgType: 'Blood Centre',
    locality: 'K.R. Market / Central Bengaluru',
    pincode: '560002',
    address: 'Fort Road, K.R. Market, Bengaluru',
    lat: 12.9634,
    lng: 77.5737,
    officialContact: '080-26701150',
    isLifeLinkVerified: false,
    licenceNote: 'Public Government Reference — Call centre directly for availability',
  },
  {
    id: 'ref-bowring',
    name: 'Bowring & Lady Curzon Hospital Blood Bank',
    orgType: 'Hospital',
    locality: 'Shivajinagar / Central Bengaluru',
    pincode: '560001',
    address: 'Lady Curzon Road, Shivajinagar, Bengaluru',
    lat: 12.9822,
    lng: 77.6042,
    officialContact: '080-25591325',
    isLifeLinkVerified: false,
    licenceNote: 'Public Government Reference — Call centre directly for availability',
  },
  {
    id: 'ref-kidwai',
    name: 'Kidwai Memorial Institute of Oncology Blood Bank',
    orgType: 'Blood Centre',
    locality: 'Koramangala / Dairy Circle',
    pincode: '560029',
    address: 'Dr. M.H. Marigowda Road, Hombegowda Nagar, Bengaluru',
    lat: 12.9371,
    lng: 77.5979,
    officialContact: '080-26094000',
    isLifeLinkVerified: false,
    licenceNote: 'Public Reference — Call centre directly for availability',
  },
  {
    id: 'ref-nimhans',
    name: 'NIMHANS Blood Bank',
    orgType: 'Blood Centre',
    locality: 'Hosur Road / Lakkasandra',
    pincode: '560029',
    address: 'Hosur Road, Lakkasandra, Bengaluru',
    lat: 12.9432,
    lng: 77.5968,
    officialContact: '080-26995000',
    isLifeLinkVerified: false,
    licenceNote: 'Public Reference — Call centre directly for availability',
  },
  {
    id: 'ref-stjohns',
    name: "St. John's Medical College Hospital Blood Centre",
    orgType: 'Hospital',
    locality: 'Koramangala',
    pincode: '560034',
    address: 'Sarjapur Road, Koramangala, Bengaluru',
    lat: 12.9296,
    lng: 77.6203,
    officialContact: '080-22065000',
    isLifeLinkVerified: false,
    licenceNote: 'Public Reference — Call centre directly for availability',
  },
];

export function BloodBanksPage({ navigate }: { navigate: (to: AppRoute) => void }) {
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [verifiedPartners, setVerifiedPartners] = useState<PartnerOrganisation[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<5 | 10 | 25>(10);
  const [centerCoord, setCenterCoord] = useState<{ lat: number; lng: number; label: string }>({
    lat: 12.9716,
    lng: 77.5946,
    label: 'Central Bengaluru (560001)',
  });
  const [geoNotice, setGeoNotice] = useState('');
  const [geoConsent, setGeoConsent] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchVerified() {
      try {
        const q = query(
          collection(db, 'partners'),
          where('verificationStatus', '==', 'Verified'),
          limit(40)
        );
        const snap = await getDocs(q);
        if (active) {
          setVerifiedPartners(snap.docs.map((d) => d.data() as PartnerOrganisation));
        }
      } catch {
        // Keep empty list if none verified yet
      }
    }
    void fetchVerified();
    return () => {
      active = false;
    };
  }, []);

  const allCentres: ReferenceCentre[] = [
    ...verifiedPartners.map((p) => ({
      id: p.partnerId,
      name: p.name,
      orgType: p.orgType,
      locality: p.locality,
      pincode: p.pincode,
      address: p.address,
      lat: p.lat,
      lng: p.lng,
      officialContact: p.officialContact,
      isLifeLinkVerified: true,
      licenceNote: `LifeLink Verified Partner · Licence ${p.licenceNumber}`,
    })),
    ...BENGALURU_PUBLIC_REFERENCE,
  ];

  const filteredCentres = allCentres
    .map((c) => ({
      ...c,
      distanceKm: haversineDistanceKm(centerCoord.lat, centerCoord.lng, c.lat, c.lng),
    }))
    .filter((c) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.locality.toLowerCase().includes(q) ||
        c.pincode.includes(q)
      );
    })
    .sort((a, b) => {
      if (a.isLifeLinkVerified !== b.isLifeLinkVerified) {
        return Number(b.isLifeLinkVerified) - Number(a.isLifeLinkVerified);
      }
      return a.distanceKm - b.distanceKm;
    });

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapDivRef.current || mapInstanceRef.current) return;
    const map = L.map(mapDivRef.current, {
      center: [12.9716, 77.5946],
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render markers & approximate service area radius circle when filters change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    map.setView([centerCoord.lat, centerCoord.lng], selectedRadiusKm === 5 ? 13 : selectedRadiusKm === 10 ? 12 : 11);

    // Approximate service area wave ring (NEVER shows exact donor homes)
    L.circle([centerCoord.lat, centerCoord.lng], {
      radius: selectedRadiusKm * 1000,
      color: '#E5383B',
      weight: 1.5,
      fillColor: '#660708',
      fillOpacity: 0.14,
    }).addTo(group);

    filteredCentres.forEach((centre) => {
      const marker = L.circleMarker([centre.lat, centre.lng], {
        radius: centre.isLifeLinkVerified ? 9 : 7,
        color: '#FFFFFF',
        weight: 2,
        fillColor: centre.isLifeLinkVerified ? '#E5383B' : '#A4161A',
        fillOpacity: 0.95,
      });

      const popupEl = document.createElement('div');
      popupEl.style.fontSize = '12px';
      popupEl.style.lineHeight = '1.45';
      const titleEl = document.createElement('strong');
      titleEl.textContent = centre.name;
      const statusEl = document.createElement('div');
      statusEl.style.color = centre.isLifeLinkVerified ? '#E5383B' : '#B1A7A6';
      statusEl.textContent = centre.isLifeLinkVerified
        ? 'LifeLink Verified Partner'
        : 'Public Reference Directory';
      const locEl = document.createElement('div');
      locEl.textContent = `${centre.locality} · PIN ${centre.pincode} (~${centre.distanceKm} km)`;
      const phoneEl = document.createElement('div');
      phoneEl.textContent = `Contact: ${centre.officialContact}`;

      popupEl.append(titleEl, statusEl, locEl, phoneEl);
      marker.bindPopup(popupEl);
      marker.addTo(group);
    });
  }, [centerCoord, selectedRadiusKm, filteredCentres.length, verifiedPartners.length]);

  const handleLocalitySelect = (pincode: string) => {
    const found = BENGALURU_LOCALITIES.find((l) => l.pincode === pincode);
    if (found) {
      setCenterCoord({ lat: found.lat, lng: found.lng, label: `${found.name} (${found.pincode})` });
    }
  };

  const handleConsentGeo = () => {
    if (!geoConsent) {
      setGeoNotice('Tick the location consent box before reading your approximate browser coordinates.');
      return;
    }
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is unavailable in this browser.');
      return;
    }
    setGeoNotice('Determining approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenterCoord({
          lat: Number(pos.coords.latitude.toFixed(3)),
          lng: Number(pos.coords.longitude.toFixed(3)),
          label: 'Your Approximate Area (Browser)',
        });
        setGeoNotice('Map centered on your approximate location to calculate distances.');
      },
      () => {
        setGeoNotice('Location access declined. Select any Bengaluru locality above.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Find Blood Banks &amp; Hospitals in Bengaluru
          </h1>
          <p className="mt-1.5 text-sm text-[#B1A7A6]">
            Explore verified LifeLink partner centres, approximate matching radii (5 km / 10 km / 25 km), and public
            reference blood banks. Donor home locations are never displayed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/dashboard/hospital')}
          className="min-h-[42px] rounded-lg border border-white/20 bg-[#161A1D] px-4 py-2 text-xs font-semibold text-white hover:border-[#E5383B]"
        >
          Register Your Blood Centre
        </button>
      </div>

      {/* Controls Bar */}
      <div className="mt-6 grid gap-4 rounded-xl border border-white/12 bg-[#161A1D] p-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <label htmlFor="bank-search" className="block text-xs text-[#B1A7A6]">
            Search by Name, Locality, or PIN Code
          </label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#B1A7A6]" />
            <input
              id="bank-search"
              type="text"
              placeholder="e.g. Koramangala, 560034, Victoria..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#0B090A] py-2.5 pl-9 pr-3 text-sm text-white focus:border-[#E5383B] focus:outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="locality-center" className="block text-xs text-[#B1A7A6]">
            Center Map on Bengaluru Locality
          </label>
          <select
            id="locality-center"
            onChange={(e) => handleLocalitySelect(e.target.value)}
            defaultValue="560001"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3 py-2.5 text-sm text-white"
          >
            {BENGALURU_LOCALITIES.map((l) => (
              <option key={l.pincode} value={l.pincode}>
                {l.name} ({l.pincode})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <span className="block text-xs text-[#B1A7A6]">Service Radius Ring</span>
          <div className="mt-1.5 flex gap-1.5">
            {([5, 10, 25] as const).map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setSelectedRadiusKm(km)}
                className={`font-mono-num flex-1 rounded-lg border py-2 text-xs font-semibold ${
                  selectedRadiusKm === km
                    ? 'border-[#E5383B] bg-[#BA181B] text-white'
                    : 'border-white/15 bg-[#0B090A] text-[#D3D3D3]'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-end gap-2 lg:col-span-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#D3D3D3]">
            <input
              type="checkbox"
              checked={geoConsent}
              onChange={(e) => setGeoConsent(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#BA181B]"
            />
            <span>Consent to approximate browser location</span>
          </label>
          <button
            type="button"
            onClick={handleConsentGeo}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#0B090A] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#E5383B]"
          >
            <Crosshair className="h-3.5 w-3.5 text-[#E5383B]" />
            Locate Me (Approximate)
          </button>
        </div>
      </div>

      {geoNotice && <p className="mt-2 text-xs text-[#B1A7A6]">{geoNotice}</p>}

      {/* Map + Directory Split */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-white/12 bg-[#161A1D] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs text-[#B1A7A6]">
            <span>
              Centered: <strong className="text-white">{centerCoord.label}</strong> · Wave ring:{' '}
              <span className="font-mono-num text-[#E5383B]">{selectedRadiusKm} km</span>
            </span>
            <span>OpenStreetMap · Leaflet</span>
          </div>
          <div ref={mapDivRef} className="h-[460px] w-full sm:h-[540px]" />
        </div>

        <div className="space-y-3 lg:col-span-5">
          <div className="rounded-lg border border-white/10 bg-[#161A1D] px-4 py-3 text-xs text-[#B1A7A6]">
            Showing <span className="font-mono-num text-white">{filteredCentres.length}</span> centres · LifeLink never
            scrapes or fabricates blood unit stock counts; always call the blood bank desk directly.
          </div>

          <div className="max-h-[500px] space-y-3 overflow-y-auto pr-1">
            {filteredCentres.map((c) => {
              const directionsUrl = `https://www.openstreetmap.org/directions?to=${encodeURIComponent(
                `${c.lat},${c.lng}`
              )}`;
              return (
                <div key={c.id} className="rounded-xl border border-white/12 bg-[#161A1D] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs">
                        {c.isLifeLinkVerified ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#E5383B]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Verified Partner
                          </span>
                        ) : (
                          <span className="text-[#B1A7A6]">Public Reference</span>
                        )}
                        <span className="text-[#B1A7A6]">·</span>
                        <span className="text-[#B1A7A6]">{c.orgType}</span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold text-white">{c.name}</h3>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[#D3D3D3] whitespace-nowrap">
                      ~{c.distanceKm} km
                    </span>
                  </div>

                  <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[#D3D3D3]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B1A7A6]" />
                    <span>
                      {c.address} ({c.pincode})
                    </span>
                  </p>
                  <p className="font-mono-num mt-1 text-xs text-[#B1A7A6]">Phone: {c.officialContact}</p>
                  <p className="mt-1 text-xs text-[#B1A7A6]">{c.licenceNote}</p>

                  <div className="mt-3 flex items-center gap-3">
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5383B] hover:text-white"
                    >
                      <span>Open Directions (OSM)</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setCenterCoord({ lat: c.lat, lng: c.lng, label: `${c.name} (${c.pincode})` })
                      }
                      className="text-xs text-[#D3D3D3] underline underline-offset-2 hover:text-white"
                    >
                      Focus on Map
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
