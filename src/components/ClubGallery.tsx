import Image from "next/image";
import { clubMoments } from "@/data/gallery";

export default function ClubGallery() {
  return <section className="gallery-section content-section" id="moments">
    <div className="section-heading"><div><p className="section-label">CLUB MAJOR A-6 · EN IMAGES</p><h2>Casablanca <em>en mouvement.</em></h2></div><span className="schedule-note">Group runs · coaching · race days</span></div>
    <div className="gallery-grid">{clubMoments.map((photo, index) => <figure className={`gallery-card gallery-card-${index + 1}`} key={photo.src}>
      <div className="gallery-image"><Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 700px) 100vw, (max-width: 1000px) 50vw, 33vw" className="object-cover" /></div>
      <figcaption><span>{photo.category}</span><strong>{photo.title}</strong></figcaption>
    </figure>)}</div>
  </section>;
}
