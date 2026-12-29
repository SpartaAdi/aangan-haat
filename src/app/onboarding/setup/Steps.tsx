"use client";

import dynamic from "next/dynamic";

/**
 * Only the open step's code reaches the phone. The server has drawn the step already, so nothing appears late. Next's
 * server needs to see each `import()` here to send that file along with the page.
 */
export const FirstStep = dynamic(() => import("./FirstStep").then((m) => m.FirstStep));
export const StatesStep = dynamic(() => import(/* webpackChunkName: "end" */ "./StatesStep").then((m) => m.StatesStep));
export const FoodStep = dynamic(() => import("./FoodStep").then((m) => m.FoodStep));
export const SendStep = dynamic(() => import(/* webpackChunkName: "end" */ "./SendStep").then((m) => m.SendStep));
export const FlatStep = dynamic(() => import("@/app/(resident)/profile/flat/FlatForm").then((m) => m.FlatForm));
export const PhotosStep = dynamic(() => import("@/app/host/photos/PhotoManager").then((m) => m.PhotoManager));
export { JustNext } from "./JustNext";
