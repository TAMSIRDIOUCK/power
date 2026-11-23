// src/components/customer/ProductDetailPage.tsx
import React, { useState } from 'react';
import { ArrowLeft, Minus, Plus, CreditCard, Tag } from 'lucide-react';
import { Product } from '../../types';
import { useApp } from '../../context/AppContext';

interface ProductDetailPageProps {
  product: Product;
  onClose: () => void;
  onGoToCart: () => void;
}

// On réutilise les mêmes couleurs et codes hexadécimaux que dans AddProductForm
const COLOR_MAP: Record<string, string> = {
  'Rouge': '#FF0000',
  'Bleu': '#0000FF',
  'Vert': '#008000',
  'Jaune': '#FFFF00',
  'Noir': '#000000',
  'Blanc': '#FFFFFF',
  'Gris': '#808080',
  'Rose': '#FFC0CB',
  'Orange': '#FFA500',
  'Violet': '#800080',
  'Marron': '#A52A2A',
  'Bordeaux': '#800020',
  'Beige': '#F5F5DC',
  'Bleu de nuit': '#191970',
  'Argent': '#C0C0C0',
};

export default function ProductDetailPage({ product, onClose, onGoToCart }: ProductDetailPageProps) {
  const { state, dispatch } = useApp();
  const [selectedVariant, setSelectedVariant] = useState(product.variants[0]);
  const [quantity, setQuantity] = useState(1);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('fr-FR').format(price) + ' F CFA';
  };

  const availableSizes = [...new Set(product.variants.filter(v => v.stock > 0).map(v => v.size))];
  const availableColors = [...new Set(product.variants.filter(v => v.stock > 0).map(v => v.color))];

  const hasPromo =
    (product.discountPercent ?? 0) > 0 && (product.discountCodes?.length ?? 0) > 0;

  const isInCart = () =>
    state.cart.some(
      (item) => item.productId === product.id && item.variantId === selectedVariant.id
    );

  const addToCart = () => {
    dispatch({
      type: 'ADD_TO_CART',
      payload: {
        productId: product.id,
        variantId: selectedVariant.id,
        quantity,
        product,
        variant: selectedVariant
      }
    });
  };

  const handleAddToCart = () => {
    if (isInCart()) {
      alert('Ce produit est déjà dans le panier !');
      return;
    }

    if (selectedVariant && selectedVariant.stock >= quantity) {
      addToCart();
      alert(`${product.name} a été ajouté au panier !`);
    }
  };

  const handleBuyNow = () => {
    if (!selectedVariant || selectedVariant.stock < quantity) return;
    if (!isInCart()) addToCart();
    onGoToCart();
  };

  const updateVariant = (size?: string, color?: string) => {
    const newVariant = product.variants.find(v => 
      (size ? v.size === size : v.size === selectedVariant.size) &&
      (color ? v.color === color : v.color === selectedVariant.color)
    );
    if (newVariant) {
      setSelectedVariant(newVariant);
      setQuantity(1);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <button
          onClick={onClose}
          className="flex items-center text-black hover:text-gray-600 transition-colors mb-6 font-serif"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Retour aux produits
        </button>

        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 p-8">
            {/* Images */}
            <div className="space-y-4">
              <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                <img
                  src={product.images[selectedImageIndex]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
              {product.images.length > 1 && (
                <div className="flex overflow-x-auto space-x-2 scrollbar-hide">
                  {product.images.map((image, index) => (
                    <div
                      key={index}
                      onClick={() => setSelectedImageIndex(index)}
                      className={`min-w-[80px] h-20 rounded-lg overflow-hidden border-2 cursor-pointer ${
                        selectedImageIndex === index ? 'border-black' : 'border-gray-200'
                      }`}
                    >
                      <img
                        src={image}
                        alt={`${product.name} ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Product Info */}
            <div className="space-y-6">
              <div>
                <h1 className="text-3xl font-serif font-bold text-gray-900 mb-2 tracking-wide">
                  {product.name}
                </h1>
                <p className="text-gray-600 leading-relaxed text-sm md:text-base font-sans">
                  {product.description}
                </p>
              </div>

              <div>
                <div className="text-3xl font-serif font-bold text-black">
                  {formatPrice(product.price)}
                </div>
                {hasPromo && (
                  <p className="mt-3 flex items-start gap-2 text-sm text-black bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 font-sans">
                    <Tag className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>
                      {product.discountPercent} % de réduction sur ce produit avec un code promo de la
                      boutique. Saisissez-le dans le panier.
                    </span>
                  </p>
                )}
              </div>

              {/* Taille */}
              {availableSizes.length > 0 && (
                <div>
                  <h3 className="text-lg font-serif font-medium text-gray-900 mb-3">Taille</h3>
                  <div className="flex flex-wrap gap-2">
                    {availableSizes.map(size => (
                      <button
                        key={size}
                        onClick={() => updateVariant(size)}
                        className={`px-4 py-2 border rounded-xl font-sans font-medium transition-colors ${
                          selectedVariant.size === size
                            ? 'border-black bg-gray-50 text-black'
                            : 'border-gray-300 text-gray-700 hover:border-gray-400'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Couleur (CORRIGÉ : Cercles de couleur) */}
              {availableColors.length > 0 && (
                <div>
                  <h3 className="text-lg font-serif font-medium text-gray-900 mb-3">Couleur</h3>
                  <div className="flex flex-wrap gap-3">
                    {availableColors.map(color => {
                      const hex = COLOR_MAP[color] || '#CCCCCC'; // Gris par défaut si non trouvé
                      
                      return (
                        <button
                          key={color}
                          onClick={() => updateVariant(undefined, color)}
                          className={`flex items-center gap-2 px-3 py-2 border rounded-xl font-sans font-medium transition-colors ${
                            selectedVariant.color === color
                              ? 'border-black bg-gray-50 text-black shadow-sm'
                              : 'border-gray-300 text-gray-700 hover:border-gray-400'
                          }`}
                        >
                          {/* Cercle de la couleur */}
                          <span 
                            className="w-5 h-5 rounded-full border border-gray-300 shadow-sm"
                            style={{ backgroundColor: hex }}
                          />
                          {color}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantité */}
              <div>
                <h3 className="text-lg font-serif font-medium text-gray-900 mb-3">Quantité</h3>
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 py-2 border border-gray-300 rounded-lg font-sans font-medium">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(Math.min(selectedVariant.stock, quantity + 1))}
                    className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    disabled={quantity >= selectedVariant.stock}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm text-gray-500 mt-2 font-sans">
                  Stock disponible: {selectedVariant.stock}
                </p>
              </div>

              {/* Boutons d'action */}
              <div className="space-y-3">
                <button
                  onClick={handleAddToCart}
                  disabled={selectedVariant.stock === 0}
                  className="w-full bg-black text-white py-4 rounded-xl font-serif font-semibold tracking-wide hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {selectedVariant.stock === 0 ? 'Rupture de stock' : 'Ajouter au panier'}
                </button>

                <button
                  onClick={handleBuyNow}
                  disabled={selectedVariant.stock === 0}
                  style={{ backgroundColor: '#14532d' }}
                  className="w-full text-white py-4 rounded-xl font-serif font-semibold tracking-wide transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center hover:brightness-90"
                >
                  <CreditCard className="w-5 h-5 mr-2" />
                  Acheter maintenant
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}