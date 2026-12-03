import { NextResponse } from 'next/server';
import { fetchStrapiList } from '../../../lib/api';

// Cache CDN court : la liste des moyens de paiement change rarement.
// Objectif : éviter qu'un cold start Vercel + Strapi fasse attendre le
// formulaire de don au premier visiteur.
export const revalidate = 60;

export async function GET() {
  try {
    const methods = await fetchStrapiList('payment-methods?populate=*&sort=displayOrder&filters[isActive][$eq]=true');
    if (!methods || methods.length === 0) {
      // Ne jamais mettre en cache un résultat vide (panne Strapi passagère).
      return NextResponse.json({ data: [] }, { headers: { 'Cache-Control': 'no-store' } });
    }
    return NextResponse.json({ data: methods }, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      }
    });
  } catch (error) {
    console.error('Error fetching payment methods:', error);
    return NextResponse.json({ data: [] }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
}
