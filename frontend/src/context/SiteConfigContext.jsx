import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { resortInfo } from '../data/resortInfo';
import { roomsData } from '../data/roomsData';
import { getPublicSiteData } from '../services/api';

const DEFAULT_HOME = {
  heroBannerUrl: 'https://content3.jdmagicbox.com/v2/comp/kolhapur/a8/0231px231.x231.240506014916.f1a8/catalogue/ajara-nisarge-resort-pethewadi-kolhapur-home-stay-ER7B5Bd59a.jpg',
  heroTitle: 'Ajara Nisarga',
  heroSubtitle: 'Resort',
  heroDescription: 'A peaceful nature retreat in Ajara, offering cozy cottages, refreshing activities, and warm hospitality.',
  welcomeTag: 'Welcome',
  welcomeTitle: 'Your Nature Escape in Ajara',
  welcomeDescription: `${resortInfo.name} offers a calm and refreshing getaway surrounded by greenery and village charm. Whether you are planning a family trip, a friends’ outing, or a peaceful weekend stay, our resort provides a comfortable base to relax and reconnect with nature.`,
  welcomeImageUrl: '/resort3.jpeg',
  propertySize: '4+ Acres'
};

const DEFAULT_ABOUT = {
  storyTitle: `About ${resortInfo.name}`,
  storyDescription: `${resortInfo.name} is located near Parewadi and Pethewadi in Ajara, Maharashtra, offering a peaceful and comfortable stay surrounded by lush greenery, hills, and fresh mountain air. Away from city noise, our resort is an ideal retreat to relax and reconnect with nature.`,
  tourTitle: 'Experience Wild Serene Beauty',
  tourDescription: `Enjoy a comfortable stay at ${resortInfo.name} with peaceful surroundings, nature views, campfire evenings, and swimming pool enjoyment.`,
  facilities: ['Swimming Pool', 'Evening Campfire', 'Rain Dance Setup', 'Home-Cooked Meals']
};

const DEFAULT_GALLERY = [
  { src: '/resort3.jpeg', alt: 'Ajara Nisarga Resort swimming pool and veranda', category: 'Resort' },
  { src: '/resort-cottage-courtyard.jpeg', alt: 'Red laterite cottage veranda under green tree canopy at Ajara Nisarga Resort', category: 'Cottages' },
  { src: '/resort-garden-pathway.jpeg', alt: 'Landscaped garden pathway leading to cottages at Ajara Nisarga Resort', category: 'Nature' },
  { src: '/resort-entrance.jpeg', alt: 'Palm-lined entrance gate of Ajara Nisarga Resort', category: 'Resort' },
  { src: 'https://images.unsplash.com/photo-1587061949409-02df41d5e562?w=1200&q=80', alt: 'Cozy cottage interior and sit-out inspiration', category: 'Cottages' },
  { src: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=1200&q=80', alt: 'Evening campfire ambience at a nature stay', category: 'Activities' },
  { src: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&q=80', alt: 'Misty greenery and natural surroundings', category: 'Nature' },
  { src: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=1200&q=80', alt: 'Swimming pool relaxation area', category: 'Swimming Pool' },
  { src: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&q=80', alt: 'Home-style meal presentation', category: 'Food' },
  { src: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1200&q=80', alt: 'Comfortable room and stay setting', category: 'Cottages' },
  { src: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&q=80', alt: 'Outdoor activity and scenic landscape', category: 'Activities' }
];

const DEFAULT_REVIEWS = [
  { id: 1, author: 'Priya Deshmukh', city: 'Pune', rating: 5, text: 'The place is very peaceful and clean. We had a relaxing stay and the food was good. Will visit again!' },
  { id: 2, author: 'Rahul Patil', city: 'Mumbai', rating: 5, text: 'Nice place for a weekend with family. The swimming pool and surroundings were well maintained.' },
  { id: 3, author: 'Sneha Kulkarni', city: 'Kolhapur', rating: 5, text: 'Rooms were clean and the staff was helpful. Overall a comfortable stay.' },
  { id: 4, author: 'Anjali Shetage', city: 'Kolhapur', rating: 5, text: 'The food felt like it was made at home. The place is calm and good for short trips.' },
  { id: 5, author: 'Rahul Shinde', city: 'Sangli', rating: 5, text: 'Good location away from city noise. Perfect for relaxing and spending quality time with family.' },
  { id: 6, author: 'Rohan Deshpande', city: 'Kolhapur', rating: 5, text: 'We hosted a birthday party here. The staff was incredibly helpful and the campfire night was the highlight!' }
];

const SiteConfigContext = createContext({
  settings: resortInfo,
  home: DEFAULT_HOME,
  about: DEFAULT_ABOUT,
  rooms: roomsData,
  offers: [],
  gallery: DEFAULT_GALLERY,
  reviews: DEFAULT_REVIEWS,
  refreshSiteData: async () => {}
});

export function SiteConfigProvider({ children }) {
  const [siteData, setSiteData] = useState({
    settings: resortInfo,
    home: DEFAULT_HOME,
    about: DEFAULT_ABOUT,
    rooms: roomsData,
    offers: [],
    gallery: DEFAULT_GALLERY,
    reviews: DEFAULT_REVIEWS
  });

  const refreshSiteData = useCallback(async () => {
    try {
      const data = await getPublicSiteData();
      setSiteData((prev) => ({
        settings: { ...resortInfo, ...(data.settings || {}) },
        home: { ...DEFAULT_HOME, ...(data.home || {}) },
        about: { ...DEFAULT_ABOUT, ...(data.about || {}) },
        rooms: Array.isArray(data.rooms) && data.rooms.length > 0 ? data.rooms : prev.rooms,
        offers: Array.isArray(data.offers) ? data.offers : prev.offers,
        gallery: Array.isArray(data.gallery) && data.gallery.length > 0 ? data.gallery : prev.gallery,
        reviews: Array.isArray(data.reviews) ? data.reviews : prev.reviews
      }));
    } catch {
      // Keep static fallback seamlessly if backend is waking up
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshSiteData();
  }, [refreshSiteData]);

  return (
    <SiteConfigContext.Provider value={{ ...siteData, refreshSiteData }}>
      {children}
    </SiteConfigContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSiteConfig() {
  return useContext(SiteConfigContext);
}
