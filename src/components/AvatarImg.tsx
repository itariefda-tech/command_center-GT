import { useState } from 'react';
import { ImageOff, User } from 'lucide-react';

interface AvatarImgProps {
  src: string;
  alt: string;
  className?: string;
  kind?: 'avatar' | 'photo';
}

export function AvatarImg({ src, alt, className = '', kind = 'avatar' }: AvatarImgProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-[#E3EAE7] text-[#64717B] ${className}`}
        role="img"
        aria-label={alt}
      >
        {kind === 'avatar' ? <User className="w-4 h-4" /> : <ImageOff className="w-5 h-5" />}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
