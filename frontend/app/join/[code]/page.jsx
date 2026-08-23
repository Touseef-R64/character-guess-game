"use client";

import JoinForm from "../../../components/JoinForm";

export default function JoinRoomWithCode({ params }) {
  return <JoinForm initialCode={(params?.code || "").toUpperCase()} />;
}
