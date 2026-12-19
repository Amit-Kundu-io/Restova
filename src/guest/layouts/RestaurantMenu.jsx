import React from "react";
import ModernMenu from "../Menu";
import ClassicMenu from "./ClassicMenu";
import CafeMenu from "./CafeMenu";
import "./layouts.css";

// Add a bespoke restaurant component here, keyed by immutable restaurant UUID.
// Each component receives the same menu, cart, adjust and disabled props.
export const restaurantPages = Object.freeze({});
const layouts = { MODERN: ModernMenu, CLASSIC: ClassicMenu, WARM: CafeMenu };

export default function RestaurantMenu(props) {
  const { restaurantId, themeStyle } = props.menu;
  const Page =
    (Object.hasOwn(restaurantPages, restaurantId) &&
      restaurantPages[restaurantId]) ||
    (Object.hasOwn(layouts, themeStyle) && layouts[themeStyle]) ||
    ModernMenu;
  return <Page {...props} />;
}
