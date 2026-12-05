import { imageUrl, money } from "../api.js";

export default function CarCard({ car, isAdmin, onAction, onDelete }) {
  return (
    <article className="car">
      <div className="pic">
        {car.sold ? <span className="soldtag">Sold</span> : car.reserved ? <span className="soldtag reserved">Reserved</span> : null}
        {car.image ? <img src={imageUrl(car.image)} alt={car.name} loading="lazy" /> : <span className="nophoto">No photo</span>}
      </div>
      <div className="body">
        <h3>{car.name}</h3>
        <span className="meta">{car.type}</span>
        <span className="price">{money(car.price)}</span>
        <span className="meta">or {money(car.rent)} per day</span>
        <div className="row">
          <button type="button" className="btn small" disabled={car.sold || car.reserved} onClick={() => onAction("buy", car)} aria-label={"Buy " + car.name}>Buy</button>
          <button type="button" className="btn ghost small" disabled={car.sold || car.reserved} onClick={() => onAction("rent", car)} aria-label={"Rent " + car.name}>Rent</button>
          <button type="button" className="btn ghost small" disabled={car.sold || car.reserved} onClick={() => onAction("drive", car)} aria-label={"Test drive " + car.name}>Test drive</button>
        </div>
        {isAdmin ? <button type="button" className="linkbtn" onClick={() => onDelete(car)}>Delete car</button> : null}
      </div>
    </article>
  );
}
