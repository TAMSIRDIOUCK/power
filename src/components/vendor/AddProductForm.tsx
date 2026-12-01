// src/components/vendor/AddProductForm.tsx
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, CheckCircle2, Tag, X } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { Product, ProductVariant } from '../../types';

interface AddProductFormProps {
  onClose: () => void;
  productToEdit?: Product | null;
}

export default function AddProductForm({ onClose, productToEdit }: AddProductFormProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    images: [''],
    isWholesale: false,
    discountPercent: '',
    discountCodes: [] as string[],
  });

  const [codeInput, setCodeInput] = useState('');
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  // ✅ Stock individuel par variante : clé = `${color}|${size}`
  const [variantStocks, setVariantStocks] = useState<Record<string, number>>({});
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [loading, setLoading] = useState(false);

  // ✅ Toutes les couleurs (y compris les nouvelles)
  const colors = [
    { name: 'Rouge', hex: '#FF0000' },
    { name: 'Bleu', hex: '#0000FF' },
    { name: 'Vert', hex: '#008000' },
    { name: 'Jaune', hex: '#FFFF00' },
    { name: 'Noir', hex: '#000000' },
    { name: 'Blanc', hex: '#FFFFFF' },
    { name: 'Gris', hex: '#808080' },
    { name: 'Rose', hex: '#FFC0CB' },
    { name: 'Orange', hex: '#FFA500' },
    { name: 'Violet', hex: '#800080' },
    { name: 'Marron', hex: '#A52A2A' },
    { name: 'Bordeaux', hex: '#800020' },
    { name: 'Beige', hex: '#F5F5DC' },
    { name: 'Bleu de nuit', hex: '#191970' },
    { name: 'Argent', hex: '#C0C0C0' },
  ];

  // ✅ Tailles vêtements
  const clothingSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Unique'];
  // ✅ Pointures chaussures 36 → 41
  const shoeSizes = ['36', '37', '38', '39', '40', '41'];
  // ✅ Toutes les tailles confondues (vêtements + pointures)
  const sizes = [...clothingSizes, ...shoeSizes];

  const DEFAULT_CATEGORY = 'general';

  const variantKey = (color: string, size: string) => `${color}|${size}`;

  const getVariantStock = (color: string, size: string) =>
    variantStocks[variantKey(color, size)] ?? 0;

  const setVariantStock = (color: string, size: string, value: number) => {
    setVariantStocks((prev) => ({ ...prev, [variantKey(color, size)]: Math.max(0, value) }));
  };

  useEffect(() => {
    if (productToEdit) {
      setFormData({
        name: productToEdit.name,
        description: productToEdit.description,
        price: productToEdit.price.toString(),
        images: productToEdit.images.length ? productToEdit.images : [''],
        isWholesale: productToEdit.isWholesale || false,
        discountPercent: productToEdit.discountPercent
          ? productToEdit.discountPercent.toString()
          : '',
        discountCodes: productToEdit.discountCodes || [],
      });

      const colorsFromVariants = [
        ...new Set(productToEdit.variants.map((v) => v.color).filter(Boolean)),
      ];
      const sizesFromVariants = [
        ...new Set(
          productToEdit.variants
            .map((v) => v.size)
            .filter((s) => s && s !== 'Standard' && s !== '')
        ),
      ];

      setSelectedColors(colorsFromVariants);
      setSelectedSizes(sizesFromVariants);

      // ✅ Restaurer le stock individuel de chaque variante existante
      const restoredStocks: Record<string, number> = {};
      productToEdit.variants.forEach((v) => {
        if (v.color && v.size) {
          restoredStocks[variantKey(v.color, v.size)] = v.stock;
        }
      });
      setVariantStocks(restoredStocks);
    }
  }, [productToEdit]);

  // ✅ Fonction d'upload nettoyée
  const uploadImage = async (file: File): Promise<string> => {
    try {
      const filePath = `products2/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage
        .from('product-images')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (error) throw error;

      const { data } = supabase.storage
        .from('product-images')
        .getPublicUrl(filePath);
        
      return data.publicUrl;
    } catch (err) {
      console.error('Erreur Storage (fallback Base64):', err);
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Erreur de conversion en base64'));
        reader.readAsDataURL(file);
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const discountPercent = parseInt(formData.discountPercent) || 0;
    if (discountPercent < 0 || discountPercent > 100) {
      alert('La réduction doit être comprise entre 0 et 100 %.');
      return;
    }
    if (discountPercent > 0 && formData.discountCodes.length === 0) {
      alert('Ajoutez au moins un code promo pour débloquer la réduction.');
      return;
    }

    setLoading(true);

    try {
      const uploadedImages = await Promise.all(
        formData.images
          .filter((img) => img.trim() !== '')
          .map(async (img, index) => {
            if (
              img.startsWith('http') ||
              (img.startsWith('data:image') && !img.includes('blob:'))
            ) {
              return img;
            }
            if (img.startsWith('blob:') || img.startsWith('data:image')) {
              try {
                const res = await fetch(img);
                const blob = await res.blob();
                const file = new File([blob], `image-${Date.now()}-${index}.png`, {
                  type: blob.type || 'image/png',
                });
                return await uploadImage(file);
              } catch (err) {
                console.error(`Erreur pour l'image ${index}:`, err);
                return img;
              }
            }
            return img;
          })
      );

      const finalImages = uploadedImages.filter(Boolean) as string[];

      let variants: ProductVariant[] = [];

      if (selectedColors.length && selectedSizes.length) {
        selectedColors.forEach((color) => {
          selectedSizes.forEach((size) => {
            variants.push({
              id: `${Date.now()}-${color}-${size}-${Math.random()}`,
              size,
              color,
              stock: getVariantStock(color, size),
              sku: `${formData.name.substring(0, 3)}-${color}-${size}`
                .toUpperCase()
                .replace(/\s/g, ''),
            });
          });
        });
      } else if (selectedColors.length) {
        selectedColors.forEach((color) => {
          variants.push({
            id: `${Date.now()}-${color}-${Math.random()}`,
            size: '',
            color,
            stock: getVariantStock(color, ''),
            sku: `${formData.name.substring(0, 3)}-${color}`
              .toUpperCase()
              .replace(/\s/g, ''),
          });
        });
      } else if (selectedSizes.length) {
        selectedSizes.forEach((size) => {
          variants.push({
            id: `${Date.now()}-${size}-${Math.random()}`,
            size,
            color: '',
            stock: getVariantStock('', size),
            sku: `${formData.name.substring(0, 3)}-${size}`
              .toUpperCase()
              .replace(/\s/g, ''),
          });
        });
      } else {
        variants.push({
          id: `${Date.now()}-default`,
          size: 'Unique',
          color: 'Standard',
          stock: 1,
          sku: `${formData.name.substring(0, 3)}-DEFAULT`
            .toUpperCase()
            .replace(/\s/g, ''),
        });
      }

      const now = new Date();

      const supabaseData = {
        name: formData.name,
        description: formData.description,
        price: parseInt(formData.price),
        category: DEFAULT_CATEGORY,
        images: finalImages.length
          ? finalImages
          : ['https://placehold.co/600x400?text=No+Image'],
        variants: variants.map((v) => ({
          size: v.size,
          color: v.color,
          stock: v.stock,
        })),
        stock: variants.reduce((sum, v) => sum + v.stock, 0),
        created_at: productToEdit?.createdAt?.toISOString() || now.toISOString(),
        updated_at: now.toISOString(),
        is_wholesale: formData.isWholesale,
        shipping_price: null,
        discount_percent: discountPercent,
        discount_codes: discountPercent > 0 ? formData.discountCodes : [],
      };

      let response;
      if (productToEdit) {
        response = await supabase
          .from('products2')
          .update(supabaseData)
          .eq('id', productToEdit.id)
          .select('*');
      } else {
        response = await supabase.from('products2').insert([supabaseData]).select('*');
      }

      if (response.error) {
        alert(`Erreur Supabase : ${response.error.message}`);
        return;
      }

      setShowSuccessMessage(true);
      setTimeout(() => {
        setShowSuccessMessage(false);
        onClose();
      }, 2000);

      if (!productToEdit) {
        setFormData({
          name: '',
          description: '',
          price: '',
          images: [''],
          isWholesale: false,
          discountPercent: '',
          discountCodes: [],
        });
        setCodeInput('');
        setSelectedColors([]);
        setSelectedSizes([]);
        setVariantStocks({});
      }
    } catch (err) {
      console.error('Erreur complète:', err);
      alert('Erreur lors de l’opération. Vérifiez la console pour plus de détails.');
    } finally {
      setLoading(false);
    }
  };

  const addImage = () =>
    setFormData({ ...formData, images: [...formData.images, ''] });

  const updateImage = (index: number, value: string) => {
    const newImages = [...formData.images];
    newImages[index] = value;
    setFormData({ ...formData, images: newImages });
  };

  const removeImage = (index: number) =>
    setFormData({
      ...formData,
      images: formData.images.filter((_, i) => i !== index),
    });

  const toggleColor = (color: string) =>
    selectedColors.includes(color)
      ? setSelectedColors(selectedColors.filter((c) => c !== color))
      : setSelectedColors([...selectedColors, color]);

  const toggleSize = (size: string) =>
    selectedSizes.includes(size)
      ? setSelectedSizes(selectedSizes.filter((s) => s !== size))
      : setSelectedSizes([...selectedSizes, size]);

  const addDiscountCode = () => {
    const code = codeInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!code) return;
    if (!formData.discountCodes.includes(code)) {
      setFormData({ ...formData, discountCodes: [...formData.discountCodes, code] });
    }
    setCodeInput('');
  };

  const removeDiscountCode = (code: string) =>
    setFormData({
      ...formData,
      discountCodes: formData.discountCodes.filter((c) => c !== code),
    });

  // ✅ Liste des combinaisons à afficher pour le stock individuel
  const stockRows: { color: string; size: string }[] = (() => {
    if (selectedColors.length && selectedSizes.length) {
      return selectedColors.flatMap((color) =>
        selectedSizes.map((size) => ({ color, size }))
      );
    }
    if (selectedColors.length) {
      return selectedColors.map((color) => ({ color, size: '' }));
    }
    if (selectedSizes.length) {
      return selectedSizes.map((size) => ({ color: '', size }));
    }
    return [];
  })();

  return (
    <div className="min-h-screen bg-gray-50 relative">
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8">
        <div className="flex items-center mb-6 sm:mb-8">
          <button
            onClick={onClose}
            className="flex items-center text-blue-600 hover:text-blue-800 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Retour au tableau de bord
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 sm:p-8">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-6 sm:mb-8">
            {productToEdit ? 'Modifier le produit' : 'Ajouter un nouveau produit'}
          </h1>

          <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
            <div>
              <label className="text-sm font-medium text-gray-700">Nom du produit *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">Description *</label>
              <textarea
                required
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                rows={4}
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">Prix (F CFA) *</label>
              <input
                type="number"
                required
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg"
              />
            </div>

            <div className="border border-green-200 bg-green-50/50 rounded-xl p-4 sm:p-5">
              <h2 className="text-base sm:text-lg font-semibold text-gray-800 flex items-center gap-2">
                <Tag className="w-5 h-5 text-green-700" />
                Réduction par code promo
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1 mb-4">
                Le client obtient la réduction sur ce produit en saisissant l'un des codes
                ci-dessous dans son panier.
              </p>

              <div>
                <label className="text-sm font-medium text-gray-700">
                  Pourcentage de réduction
                </label>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formData.discountPercent}
                    onChange={(e) => setFormData({ ...formData, discountPercent: e.target.value })}
                    placeholder="Ex : 20"
                    className="w-32 px-3 py-2 border border-gray-300 rounded-lg bg-white"
                  />
                  <span className="text-gray-600">%</span>
                </div>
                {parseInt(formData.price) > 0 && parseInt(formData.discountPercent) > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    Prix avec le code :{' '}
                    {new Intl.NumberFormat('fr-FR').format(
                      Math.round(
                        (parseInt(formData.price) *
                          (100 - Math.min(parseInt(formData.discountPercent), 100))) / 100
                      )
                    )}{' '}
                    F CFA
                  </p>
                )}
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-gray-700">
                  Codes promo (un ou plusieurs)
                </label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addDiscountCode();
                      }
                    }}
                    placeholder="Ex : BIENVENUE20"
                    className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg bg-white uppercase"
                  />
                  <button
                    type="button"
                    onClick={addDiscountCode}
                    disabled={!codeInput.trim()}
                    className="flex items-center px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Ajouter
                  </button>
                </div>

                {formData.discountCodes.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {formData.discountCodes.map((code) => (
                      <span
                        key={code}
                        className="inline-flex items-center gap-1 text-sm font-medium bg-white border border-green-300 text-green-800 px-3 py-1 rounded-full"
                      >
                        {code}
                        <button
                          type="button"
                          onClick={() => removeDiscountCode(code)}
                          aria-label={`Supprimer le code ${code}`}
                          className="hover:text-red-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="isWholesale"
                checked={formData.isWholesale}
                onChange={(e) => setFormData({ ...formData, isWholesale: e.target.checked })}
                className="w-5 h-5 text-blue-600 rounded"
              />
              <label htmlFor="isWholesale" className="text-sm font-medium text-gray-700">
                Produit en gros (vente par lot)
              </label>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">Images du produit *</label>
              <div className="space-y-3 mt-2">
                {formData.images.map((img, index) => (
                  <div
                    key={index}
                    className="flex flex-col sm:flex-row sm:items-center space-y-3 sm:space-y-0 sm:space-x-3"
                  >
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => updateImage(index, reader.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg"
                    />
                    {img && (
                      <img
                        src={img}
                        alt="Preview"
                        className="w-20 h-20 object-cover rounded-lg border"
                      />
                    )}
                    {formData.images.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addImage}
                  className="flex items-center text-blue-600 hover:underline"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Ajouter une image
                </button>
              </div>
            </div>

            <div className="border-t pt-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Variantes du produit</h2>

              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Couleurs disponibles</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {colors.map((c) => (
                    <label key={c.name} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={selectedColors.includes(c.name)}
                        onChange={() => toggleColor(c.name)}
                        className="form-checkbox h-4 w-4"
                        style={{ accentColor: c.hex }}
                      />
                      <span className="flex items-center space-x-1">
                        <span
                          className="w-4 h-4 rounded-full border border-gray-300"
                          style={{ backgroundColor: c.hex }}
                        ></span>
                        <span>{c.name}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Tailles vêtements
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {clothingSizes.map((size) => (
                    <label key={size} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={selectedSizes.includes(size)}
                        onChange={() => toggleSize(size)}
                        className="form-checkbox h-4 w-4"
                      />
                      <span className="font-medium">{size}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Pointures chaussures
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {shoeSizes.map((size) => (
                    <label key={size} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={selectedSizes.includes(size)}
                        onChange={() => toggleSize(size)}
                        className="form-checkbox h-4 w-4"
                      />
                      <span className="font-medium">{size}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Stock par variante (couleur × taille / pointure)
                </p>

                {stockRows.length === 0 ? (
                  <p className="text-xs text-gray-500 mt-1">
                    Sélectionnez au moins une couleur et/ou une taille pour définir le stock
                    de chaque variante.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm border border-gray-200 rounded-lg">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium text-gray-700">
                            Couleur
                          </th>
                          <th className="text-left px-3 py-2 font-medium text-gray-700">
                            Taille / Pointure
                          </th>
                          <th className="text-left px-3 py-2 font-medium text-gray-700">
                            Stock
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {stockRows.map(({ color, size }) => (
                          <tr
                            key={variantKey(color, size)}
                            className="border-t border-gray-100"
                          >
                            <td className="px-3 py-2">
                              {color ? (
                                <span className="flex items-center space-x-1">
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-gray-300 inline-block"
                                    style={{
                                      backgroundColor:
                                        colors.find((c) => c.name === color)?.hex ||
                                        '#CCCCCC',
                                    }}
                                  ></span>
                                  <span>{color}</span>
                                </span>
                              ) : (
                                <span className="text-gray-400">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {size || <span className="text-gray-400">—</span>}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={getVariantStock(color, size)}
                                onChange={(e) =>
                                  setVariantStock(
                                    color,
                                    size,
                                    parseInt(e.target.value) || 0
                                  )
                                }
                                className="w-24 px-2 py-1 border border-gray-300 rounded-lg"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <p className="text-xs text-gray-500 mt-2">
                  {stockRows.length > 0
                    ? `Stock total : ${stockRows.reduce(
                        (sum, { color, size }) => sum + getVariantStock(color, size),
                        0
                      )} unité(s) sur ${stockRows.length} variante(s).`
                    : 'Sélectionnez au moins une couleur et/ou une taille.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end space-y-3 sm:space-y-0 sm:space-x-4 mt-6">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto px-6 py-2 bg-blue-800 text-white rounded-lg hover:bg-blue-900 disabled:opacity-50"
              >
                {loading ? 'En cours...' : productToEdit ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showSuccessMessage && (
        <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-green-100 text-green-800 px-6 py-3 rounded-lg shadow-lg flex items-center space-x-3 z-50">
          <CheckCircle2 className="w-5 h-5" />
          <span>Produit {productToEdit ? 'modifié' : 'ajouté'} avec succès !</span>
        </div>
      )}
    </div>
  );
}