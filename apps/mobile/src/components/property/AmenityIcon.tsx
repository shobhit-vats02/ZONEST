import {
  ArrowUpDown,
  BedDouble,
  BookOpen,
  Car,
  CookingPot,
  DoorClosed,
  Droplets,
  Dumbbell,
  Refrigerator,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Sun,
  Trees,
  UtensilsCrossed,
  Video,
  WashingMachine,
  Waves,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

import { ZText } from '../ui/ZText';

const AMENITY_ICONS: Record<string, LucideIcon> = {
  wifi: Wifi,
  ac: Snowflake,
  refrigerator: Refrigerator,
  washing_machine: WashingMachine,
  water_purifier: Droplets,
  bed: BedDouble,
  wardrobe: DoorClosed,
  study_table: BookOpen,
  kitchen: CookingPot,
  furnished_kitchen: UtensilsCrossed,
  power_backup: Zap,
  security: ShieldCheck,
  cctv: Video,
  parking: Car,
  lift: ArrowUpDown,
  gym: Dumbbell,
  pool: Waves,
  balcony: Sun,
  garden: Trees,
  hot_water: Droplets,
};

export function amenityIconForCode(code: string): LucideIcon {
  return AMENITY_ICONS[code] ?? Sparkles;
}

export function AmenityIcon({
  code,
  size = 20,
  color,
}: {
  code: string;
  size?: number;
  color?: string;
}) {
  const { colors } = useTheme();
  const resolvedColor = color ?? colors.primary;
  switch (code) {
    case 'wifi':
      return <Wifi size={size} color={resolvedColor} />;
    case 'ac':
      return <Snowflake size={size} color={resolvedColor} />;
    case 'refrigerator':
      return <Refrigerator size={size} color={resolvedColor} />;
    case 'washing_machine':
      return <WashingMachine size={size} color={resolvedColor} />;
    case 'water_purifier':
      return <Droplets size={size} color={resolvedColor} />;
    case 'bed':
      return <BedDouble size={size} color={resolvedColor} />;
    case 'wardrobe':
      return <DoorClosed size={size} color={resolvedColor} />;
    case 'study_table':
      return <BookOpen size={size} color={resolvedColor} />;
    case 'kitchen':
      return <CookingPot size={size} color={resolvedColor} />;
    case 'furnished_kitchen':
      return <UtensilsCrossed size={size} color={resolvedColor} />;
    case 'power_backup':
      return <Zap size={size} color={resolvedColor} />;
    case 'security':
      return <ShieldCheck size={size} color={resolvedColor} />;
    case 'cctv':
      return <Video size={size} color={resolvedColor} />;
    case 'parking':
      return <Car size={size} color={resolvedColor} />;
    case 'lift':
      return <ArrowUpDown size={size} color={resolvedColor} />;
    case 'gym':
      return <Dumbbell size={size} color={resolvedColor} />;
    case 'pool':
      return <Waves size={size} color={resolvedColor} />;
    case 'balcony':
      return <Sun size={size} color={resolvedColor} />;
    case 'garden':
      return <Trees size={size} color={resolvedColor} />;
    case 'hot_water':
      return <Droplets size={size} color={resolvedColor} />;
    default:
      return <Sparkles size={size} color={resolvedColor} />;
  }
}

export function AmenityChip({ code, label }: { code: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: 6,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceElevated,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <AmenityIcon code={code} size={15} />
      <ZText variant="caption" style={{ fontSize: 12, lineHeight: 16 }}>
        {label}
      </ZText>
    </View>
  );
}
