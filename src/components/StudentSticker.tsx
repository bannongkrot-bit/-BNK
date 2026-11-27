import React, { useState } from 'react';
import { Smile } from 'lucide-react';
import { Gender } from '../types/health';

const BOY_STICKER_SRC = '/src/assets/images/cute_boy_sticker_1795745311097.jpg';
const GIRL_STICKER_SRC = '/src/assets/images/cute_girl_sticker_1795745311243.jpg';

interface StudentStickerProps {
  gender: Gender;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StudentStickerProps['size']>, string> = {
  xs: 'h-7 w-7 rounded-lg',
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-11 w-11 rounded-2xl',
  lg: 'h-14 w-14 rounded-2xl',
};

export const StudentSticker: React.FC<StudentStickerProps> = ({
  gender,
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const src = gender === 'male' ? BOY_STICKER_SRC : GIRL_STICKER_SRC;
  const alt =
    gender === 'male'
      ? 'สติกเกอร์นักเรียนชายน่ารักสวมหมวกสีฟ้า'
      : 'สติกเกอร์นักเรียนหญิงน่ารักผูกโบว์สีชมพู';

  const borderClass =
    gender === 'male'
      ? 'border-sky-200/90 bg-sky-50 text-sky-600'
      : 'border-rose-200/90 bg-rose-50 text-rose-500';

  if (failed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border ${SIZE_CLASSES[size]} ${borderClass} ${className}`}
        aria-label={alt}
      >
        <Smile className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 border object-cover ${SIZE_CLASSES[size]} ${borderClass} ${className}`}
    />
  );
};
