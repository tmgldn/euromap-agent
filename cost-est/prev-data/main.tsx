import { render } from "preact";
import { Map } from "./Map";
import "leaflet/dist/leaflet.css";
import "./index.scss";

render(<Map />, document.getElementById("app")!);
