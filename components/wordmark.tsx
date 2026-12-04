"use client";
import { useId } from "react";
/** Custom vector lettering based on the supplied TRIVORA poster. */
export function Wordmark() {
  const id = useId().replaceAll(":", "");
  return (
    <svg
      className="trivora-wordmark"
      viewBox="0 0 870 166"
      role="img"
      aria-label="TRIVORA"
    >
      <defs>
        <linearGradient
          id={id}
          x1="0"
          y1="0"
          x2=".85"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor="#A78BFA" />
          <stop offset=".32" stopColor="#F8F7FF" />
          <stop offset=".61" stopColor="#B8B3C9" />
          <stop offset=".82" stopColor="#E83E8C" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id={id + "orbit"}>
          <stop stopColor="#7C3AED" stopOpacity="0" />
          <stop offset=".6" stopColor="#7C3AED" />
          <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
      <ellipse
        cx="439"
        cy="117"
        rx="426"
        ry="32"
        transform="rotate(-7 439 117)"
        fill="none"
        stroke={"url(#" + id + "orbit)"}
        strokeWidth="1.6"
      />
      <g fill={"url(#" + id + ")"}>
        <path d="M14 22H151V55C137 31 121 25 99 25H96V140H64V25H61C39 25 25 32 14 55Z" />
        <path d="M163 22H208C252 22 269 31 269 50C269 69 249 77 226 78L261 122C270 133 279 138 289 140H247C236 140 230 136 223 127L195 89V140H163V78H194C222 78 236 68 236 50C236 31 225 24 208 24H163Z" />
        <path d="M292 22H323V140H292Z" />
        <path d="M337 22H374L418 105L454 38C459 29 457 24 448 22H478C468 25 465 31 459 42L405 141Z" />
        <path
          fillRule="evenodd"
          d="M540 20C593 20 618 45 618 81C618 117 589 142 540 142C491 142 465 119 465 81C465 44 490 20 540 20ZM540 23C512 23 498 46 498 81C498 115 512 139 540 139C568 139 584 115 584 81C584 46 568 23 540 23Z"
        />
        <path d="M632 22H677C721 22 738 31 738 50C738 69 718 77 695 78L730 122C739 133 748 138 758 140H716C705 140 699 136 692 127L664 89V140H632V78H663C691 78 705 68 705 50C705 31 694 24 677 24H632Z" />
        <path d="M800 20L870 140H833L785 56L748 121C742 133 744 138 754 140H725C735 137 739 129 746 117Z" />
      </g>
      <g fill="#F8F7FF">
        <path d="M541 52C543 74 547 78 563 81C547 83 543 88 541 111C539 88 535 83 519 81C535 78 539 74 541 52Z" />
        <path d="M804 95C805 104 808 107 817 109C808 110 805 113 804 123C802 113 800 110 791 109C800 107 802 104 804 95Z" />
      </g>
    </svg>
  );
}
