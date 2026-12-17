"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { clubMoments } from "@/data/gallery";
import { supabase } from "@/lib/supabase";
import type { GalleryPhoto } from "@/types/club";

export default function ClubGallery() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>(clubMoments);

  useEffect(() => {
    let active = true;
    async function loadPhotos() {
      if (!supabase) return;
      const { data, error } = await supabase.from("gallery_images").select("id,title,caption,image_url,created_at").order("created_at", { ascending: false });
      if (!active || error || !data?.length) return;
      setPhotos(data.map((row) => ({
        src: row.image_url,
        alt: row.caption || row.title || "Club Major A-6 à Casablanca",
        title: row.title || "Club Major A-6",
        caption: row.caption || "",
        category: "CASABLANCA · CLUB MAJOR A-6",
      })));
    }
    void loadPhotos();
    return () => { active = false; };
  }, []);

  return <section className="gallery-section content-section" id="moments">
    <div className="section-heading"><div><p className="section-label">CLUB MAJOR A-6 · EN IMAGES</p><h2>Casablanca <em>en mouvement.</em></h2></div><span className="schedule-note">Group runs · coaching · race days</span></div>
    <div className="gallery-grid">{photos.map((photo, index) => <figure className={`gallery-card gallery-card-${index + 1}`} key={photo.src}>
      <div className="gallery-image"><Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 700px) 100vw, (max-width: 1000px) 50vw, 33vw" className="object-cover" /></div>
      <figcaption><span>{photo.category}</span><strong>{photo.title}</strong>{photo.caption && <p>{photo.caption}</p>}</figcaption>
    </figure>)}</div>
  </section>;
}
