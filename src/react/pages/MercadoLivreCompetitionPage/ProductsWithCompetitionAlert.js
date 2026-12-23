import React from 'react';
import { View } from 'react-native';
import { app_type } from '@appType';
import Products from '@controleonline/ui-products/src/react/pages/Products';
import CompetitionAlertBanner from './CompetitionAlertBanner';

// Products route (ui-products#55): the competition notice sits above the unchanged products screen, in the
// manager only. It is a wrapper on purpose: `Products.js` is replaced as a whole by app-community patches
// (manager audit / single item flow), so editing it would break their hash checks.
export default function ProductsWithCompetitionAlert(props) {
  const params = props.route?.params || {};
  const showAlert =
    String(app_type || '').toUpperCase() === 'MANAGER' &&
    params.interactionMode !== 'pdv' &&
    String(params.context || 'products').trim().toLowerCase() !== 'supplies';

  if (!showAlert) return <Products {...props} />;
  return (
    <View style={{ flex: 1 }}>
      <CompetitionAlertBanner navigation={props.navigation} />
      <Products {...props} />
    </View>
  );
}
