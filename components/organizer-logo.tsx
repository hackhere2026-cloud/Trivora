import Image from "next/image";
export function OrganizerLogo() {
  return (
    <Image
      className="organizer-logo"
      src="/hackhere-logo.png"
      alt="HackHere"
      width={180}
      height={120}
      sizes="90px"
    />
  );
}
